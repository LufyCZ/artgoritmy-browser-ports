import {encodeMemoryBmpPNG} from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import {InkSurface} from './GdiLine.js';
import {Settings} from './Settings.js';
import {numericValue, setValue, wireNumeric} from './GUI.js';
import {Dron, DronManager} from './Dron.js';
import {DronControl} from './DronControl.js';
import {Pattern_Absolute} from './Pattern_Absolute.js';
import {Pattern_Relative} from './Pattern_Relative.js';
import {Pattern_Chaos} from './Pattern_Chaos.js';
import {Ink_Classic} from './Ink_Classic.js';
import {Ink_3D} from './Ink_3D.js';
import {Ink_Opac} from './Ink_Opac.js';
import {FormSettings} from './FormSettings.js';
import {FormManual} from './FormManual.js';
import {MessageBox, modal, guard, ShowException} from './Dialogs.js';
import {dronLocalSaveTarget, dronSaveDraft, dronSaveName} from './SaveName.js';
import {observeDrawingLocks} from './LockArtwork.js';
import {bindProgramMenu} from './ProgramMenu.js';

export class FormMain {
    constructor(lock) {
        this.dronsNoParent = []; this.dronControls = []; this.selectedDron = null;
        this.dronCounter = 0; this.KnownPatterns = []; this.KnownInks = []; this.saveFileName = 'Výsledek'; this.savedNames = new Set();
        this.saveFolder = null;
        this.selectedNode = null; this.drawTimer = null; this.emulating = false; this.exceptionOpen = false;
        this.ui = {};
        for (const el of document.querySelectorAll('[id]')) this.ui[el.id] = el;
        observeDrawingLocks([this.ui.panelLeftLock,this.ui.panelRightLock],lock);
        this.Tutorial();
        this.recreateHierarchy();
        this.recreateDronControls();
        this.SetComboBoxes();
        this.bindEvents();
    }
    newDronID() { this.dronCounter = (this.dronCounter + 1) | 0; return 'd_' + this.dronCounter; }
    newDronName() { return 'Nový dron (' + this.dronCounter + ')'; }
    SetComboBoxes() {
        this.ui.cbPattern.replaceChildren(); this.ui.cbInk.replaceChildren();
        // Assembly metadata order follows DronDraw.csproj's Compile entries.
        this.KnownPatterns = [new Pattern_Chaos(), new Pattern_Relative(), new Pattern_Absolute()];
        this.KnownInks = [new Ink_3D(), new Ink_Opac(), new Ink_Classic()];
        this.ui.cbPattern.add(new Option('-', '-')); this.ui.cbInk.add(new Option('-', '-'));
        for (const pattern of this.KnownPatterns) this.ui.cbPattern.add(new Option(pattern.GetPatternName(), pattern.GetPatternName()));
        for (const ink of this.KnownInks) this.ui.cbInk.add(new Option(ink.GetInkName(), ink.GetInkName()));
        this.ui.cbPattern.selectedIndex = -1; this.ui.cbInk.selectedIndex = -1;
    }
    Tutorial() {
        const d1 = new Dron(this.newDronID(), 'Ukázkový dron 1');
        const d2 = new Dron(this.newDronID(), 'Ukázkový dron 2');
        const d3 = new Dron(this.newDronID(), 'Ukázkový dron 3');
        const d4 = new Dron(this.newDronID(), 'Ukázkový dron 4');
        const d5 = new Dron(this.newDronID(), 'Ukázkový dron 5');
        const d6 = new Dron(this.newDronID(), 'Ukázkový dron 6');
        this.dronsNoParent.push(d1, d2, d3); d2.Children.push(d4, d5); this.dronsNoParent.push(d6);
        d1.Position = {X: 20, Y: 20}; d2.Position = {X: 230, Y: 55}; d3.Position = {X: 20, Y: 380};
        d4.Position = {X: -50, Y: -50}; d5.Position = {X: -20, Y: -50}; d5.Rotation = 40;
        d6.Position = {X: 50, Y: 180};
        d1.Pattern = new Pattern_Absolute(); d1.Ink = new Ink_3D();
        d2.Pattern = new Pattern_Relative(); d2.Ink = new Ink_Classic();
        d3.Pattern = new Pattern_Chaos(); d3.Ink = new Ink_Opac();
        d4.Pattern = new Pattern_Absolute(); d4.Ink = new Ink_Classic();
        d5.Pattern = new Pattern_Absolute(); d5.Ink = new Ink_Classic();
        d6.Pattern = new Pattern_Absolute(); d6.Ink = new Ink_Classic();
    }
    bindEvents() {
        const events = {
            newDrawing: () => this.novýVýkresToolStripMenuItem_Click(), closeApp: () => this.zavřítAplikaciToolStripMenuItem_Click(),
            menuSettings: () => this.DoSettings(), megaSettings: () => this.DoSettings(),
            about: () => this.oAplikaciToolStripMenuItem_Click(), manual: () => new FormManual().ShowDialog(),
            darkMenuButon4: () => this.darkMenuButon4_Click(), darkMenuButon5: () => this.darkMenuButon5_Click(), darkMenuButon6: () => this.recreateHierarchy(),
            megaPlay: () => { this.EmulateModeOn(); this.Emulate(false); },
            megaFast: () => { this.EmulateModeOn(); this.Emulate(true); },
            megaSave: () => this.megaSave_Click(), megaBack: () => this.megaBack_Click(), megaCancel: () => this.megaCancel_Click()
        };
        for (const [name, callback] of Object.entries(events)) this.ui[name].addEventListener('click', guard(callback));
        bindProgramMenu(this.ui.programMenu);
        this.ui.tbDronName.addEventListener('input', guard(() => this.tbDronName_TextChanged()));
        for (const axis of ['X','Y','R']) {
            const input = this.ui['tbPos' + axis];
            wireNumeric(input);
            input.addEventListener('valuechanged', guard(() => {
                const value = numericValue(input);
                if (this.selectedDron !== null && this.selectedNode !== null) {
                    if (axis === 'R') this.selectedDron.Rotation = value;
                    else this.ChangePos(this.selectedDron, {...this.selectedDron.Position, [axis]: value});
                }
            }));
        }
        this.ui.cbPattern.addEventListener('change', guard(() => this.cbPattern_SelectedIndexChanged()));
        this.ui.cbInk.addEventListener('change', guard(() => this.cbInk_SelectedIndexChanged()));
        for (const [id, css, min] of [['splitter1','--left',150], ['splitter2','--right',150]]) {
            const el = this.ui[id];
            let startX, startWidth;
            const resize = value => {
                const other = Number.parseFloat(getComputedStyle(this.ui.application).getPropertyValue(css === '--left' ? '--right' : '--left'));
                const max = this.ui.application.clientWidth - other - 8 - 25;
                this.ui.application.style.setProperty(css, Math.max(min, Math.min(max, value)) + 'px');
            };
            el.addEventListener('pointerdown', e => {
                startX = e.clientX; startWidth = Number.parseFloat(getComputedStyle(this.ui.application).getPropertyValue(css)); el.setPointerCapture(e.pointerId);
            });
            el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) resize(startWidth + (e.clientX - startX) * (css === '--left' ? 1 : -1)); });
            el.addEventListener('keydown', e => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); resize(Number.parseFloat(getComputedStyle(this.ui.application).getPropertyValue(css)) + (e.key === 'ArrowLeft' ? -10 : 10) * (css === '--left' ? 1 : -1)); }
            });
        }
    }
    recreateHierarchy() {
        const treeHadFocus = this.ui.hierarchy.contains(document.activeElement);
        this.ui.hierarchy.replaceChildren();
        this.nodes = new Map();
        this.treeSearch = null;
        const ul = document.createElement('ul'); ul.setAttribute('role', 'presentation'); this.ui.hierarchy.append(ul);
        const root = this.addTreeNode('ROOT', 'Levý horní roh obrazu', ul, null);
        for (const d of this.dronsNoParent) this.addDroneToHierarchy(d, root);
        this.hierarchy_AfterSelect(root);
        if (treeHadFocus) root.row.focus({preventScroll: true});
    }
    addTreeNode(id, name, collection, parent) {
        const node = {id, parent, children: [], expanded: true};
        node.element = document.createElement('li'); node.element.setAttribute('role', 'treeitem');
        node.element.setAttribute('aria-selected', 'false'); node.element.dataset.id = id;
        node.row = document.createElement('div'); node.row.className = 'treeRow'; node.row.tabIndex = -1;
        node.toggle = document.createElement('button'); node.toggle.className = 'treeToggle'; node.toggle.tabIndex = -1;
        node.label = document.createElement('span'); node.label.className = 'nodeName'; node.label.textContent = name;
        node.label.id = `node-name-${id}`; node.element.setAttribute('aria-labelledby', node.label.id);
        node.list = document.createElement('ul'); node.list.setAttribute('role', 'group');
        node.row.append(node.toggle, node.label); node.element.append(node.row, node.list); collection.append(node.element);
        node.row.addEventListener('click', guard(() => { this.hierarchy_AfterSelect(node); node.row.focus(); }));
        node.toggle.addEventListener('click', guard(e => {
            e.stopPropagation();
            this.setTreeExpanded(node, !node.expanded);
            this.selectTreeNode(this.selectedNode);
        }));
        node.row.addEventListener('dblclick', guard(() => this.setTreeExpanded(node, !node.expanded)));
        node.row.addEventListener('keydown', guard(e => this.treeKeydown(e, node)));
        if (parent) { parent.children.push(node); this.refreshToggle(parent); }
        this.nodes.set(id, node); this.refreshToggle(node); return node;
    }
    selectTreeNode(node) {
        if (!node) return;
        if (node !== this.selectedNode) this.hierarchy_AfterSelect(node);
        node.row.focus({preventScroll: true});
        node.row.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
    setTreeExpanded(node, expanded) {
        if (!node.children.length || node.expanded === expanded) return;
        node.expanded = expanded;
        node.list.hidden = !expanded;
        this.refreshToggle(node);
        if (!expanded && node.list.contains(this.selectedNode?.element ?? null)) this.selectTreeNode(node);
    }
    expandTreeBranch(node) {
        this.setTreeExpanded(node, true);
        for (const child of node.children) this.expandTreeBranch(child);
    }
    treeKeydown(event, node) {
        const {key, code} = event;
        if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || key === 'Shift') return;
        const visible = [...this.ui.hierarchy.querySelectorAll('[data-id]')]
            .map(element => this.nodes.get(element.dataset.id))
            .filter(item => item.row.getClientRects().length);
        const index = visible.indexOf(node);
        if (/^[\p{L}\p{N}]$/u.test(key)) {
            event.preventDefault();
            this.searchTree(key, visible, index);
            return;
        }
        this.treeSearch = null;
        if (code === 'NumpadAdd' || code === 'NumpadSubtract') {
            event.preventDefault();
            this.setTreeExpanded(node, code === 'NumpadAdd');
            return;
        }
        if (code === 'NumpadMultiply') {
            event.preventDefault();
            this.expandTreeBranch(node);
            return;
        }
        switch (key) {
            case 'Home': event.preventDefault(); this.selectTreeNode(visible[0]); break;
            case 'End': event.preventDefault(); this.selectTreeNode(visible.at(-1)); break;
            case 'ArrowDown': event.preventDefault(); this.selectTreeNode(visible[index + 1]); break;
            case 'ArrowUp': event.preventDefault(); this.selectTreeNode(visible[index - 1]); break;
            case 'ArrowLeft':
                event.preventDefault();
                if (node.expanded && node.children.length) this.setTreeExpanded(node, false);
                else this.selectTreeNode(node.parent);
                break;
            case 'ArrowRight':
                event.preventDefault();
                if (node.expanded) this.selectTreeNode(node.children[0]);
                else this.setTreeExpanded(node, true);
                break;
            case 'PageDown':
            case 'PageUp':
                event.preventDefault();
                this.pageTree(visible, index, key === 'PageDown');
                break;
        }
    }
    pageTree(visible, index, down) {
        const tree = this.ui.hierarchy;
        const top = tree.getBoundingClientRect().top + tree.clientTop;
        const first = visible.findIndex(item => item.row.getBoundingClientRect().bottom > top);
        const page = Math.max(1, Math.floor(tree.clientHeight / visible[index].row.offsetHeight));
        const last = Math.min(visible.length - 1, first + page - 1);
        const step = Math.max(1, page - 1);
        // WinForms first selects the viewport edge. From that edge it keeps
        // one row of overlap as it moves to the next page.
        const target = down ? (index < last ? last : index + step) : (index > first ? first : index - step);
        this.selectTreeNode(visible[Math.max(0, Math.min(visible.length - 1, target))]);
    }
    searchTree(key, visible, index) {
        const character = key.toLocaleLowerCase('cs-CZ');
        const time = performance.now();
        const previous = this.treeSearch;
        const prefix = previous && time - previous.time < 1000 && previous.prefix !== character ? previous.prefix : '';
        const query = prefix + character;
        this.treeSearch = {prefix: query, time};
        const start = index + (prefix ? 0 : 1);
        const candidates = [...visible.slice(start), ...visible.slice(0, start)];
        this.selectTreeNode(candidates.find(node => node.label.textContent.toLocaleLowerCase('cs-CZ').startsWith(query)));
    }
    refreshToggle(node) {
        node.toggle.textContent = node.children.length ? (node.expanded ? '⊟' : '⊞') : '';
        node.toggle.style.visibility = node.children.length ? '' : 'hidden';
        node.toggle.setAttribute('aria-label', node.expanded ? 'Sbalit' : 'Rozbalit');
        if (node.children.length) node.element.setAttribute('aria-expanded', String(node.expanded));
        else node.element.removeAttribute('aria-expanded');
    }
    recreateDronControls() {
        this.ui.dronControls.replaceChildren(); this.dronControls = [];
        for (const d of this.dronsNoParent) this.addDronControls(d, null);
    }
    addDronControls(d, parent) {
        const dc = new DronControl(); dc.ID = d.ID;
        this.ui.dronControls.append(dc.element);
        if (parent !== null) {
            const dcp = DronManager.FindControlOfDron(parent.ID, this.dronControls);
            dc.SetToPos(d.Position, {X: dcp.Location.X + Math.trunc(dcp.Width / 2), Y: dcp.Location.Y + Math.trunc(dcp.Height / 2)});
        } else dc.SetToPos(d.Position, {X: 0, Y: 0});
        this.dronControls.push(dc);
        dc.element.setAttribute('aria-label', d.Name);
        dc.element.addEventListener('click', guard(() => this.Dc_Click(dc)));
        for (const c of d.Children) this.addDronControls(c, d);
    }
    Dc_Click(dc) {
        if (this.selectedDron !== null) {
            const lastCtrl = DronManager.FindControlOfDron(this.selectedDron.ID, this.dronControls);
            lastCtrl.Selected = false; lastCtrl.SetImage();
        }
        const d = DronManager.FindDronByID(dc.ID, this.dronsNoParent); this.selectedDron = d;
        const node = this.nodes.get(d.ID);
        if (!node) throw new Error('Index was outside the bounds of the array.');
        for (let p = node.parent; p; p = p.parent) { p.expanded = true; p.list.hidden = false; this.refreshToggle(p); }
        this.hierarchy_AfterSelect(node); node.row.focus();
    }
    addDroneToHierarchy(d, node) {
        const nod = this.addTreeNode(d.ID, d.Name, node.list, node);
        for (const c of d.Children) this.addDroneToHierarchy(c, nod);
    }
    darkMenuButon4_Click() {
        if (this.selectedNode === null) return;
        const par = this.selectedNode;
        const d = new Dron(this.newDronID(), this.newDronName());
        const dc = new DronControl(); dc.ID = d.ID; this.ui.dronControls.prepend(dc.element); this.dronControls.push(dc);
        dc.element.setAttribute('aria-label', d.Name); dc.element.addEventListener('click', guard(() => this.Dc_Click(dc)));
        const nt = this.addTreeNode(d.ID, d.Name, par.list, par);
        if (par.id === 'ROOT') {
            this.dronsNoParent.push(d); dc.SetToPos({X: 0, Y: 0}, {X: 0, Y: 0});
        } else {
            const p = DronManager.FindDronByID(par.id, this.dronsNoParent);
            const dcp = DronManager.FindControlOfDron(p.ID, this.dronControls);
            dc.SetToPos(d.Position, {X: dcp.Location.X + Math.trunc(dcp.Width / 2), Y: dcp.Location.Y + Math.trunc(dcp.Height / 2)});
            p.Children.push(d);
        }
        par.expanded = true; par.list.hidden = false; this.refreshToggle(par);
        this.hierarchy_AfterSelect(nt); nt.row.scrollIntoView({block: 'nearest'});
    }
    async darkMenuButon5_Click() {
        if (this.selectedNode === null || this.selectedNode.id === 'ROOT') return;
        if (!await MessageBox('Opravdu smazat drona ' + this.selectedNode.label.textContent + ' a jeho potomky?', 'Dotaz', true)) return;
        const nod = this.selectedNode, id = nod.id;
        const d = DronManager.FindDronByID(id, this.dronsNoParent);
        const p = DronManager.ParentOfLastFound;
        const list = p === null ? this.dronsNoParent : p.Children;
        const index = list.indexOf(d); if (index !== -1) list.splice(index, 1);
        const siblings = nod.parent.children, at = siblings.indexOf(nod);
        this.hierarchy_AfterSelect(siblings[at + 1] || siblings[at - 1] || nod.parent);
        siblings.splice(at, 1); this.refreshToggle(nod.parent); nod.element.remove();
        const forget = n => { this.nodes.delete(n.id); for (const c of n.children) forget(c); }; forget(nod);
        const dc = DronManager.FindControlOfDron(id, this.dronControls);
        this.dronControls.splice(this.dronControls.indexOf(dc), 1); dc.element.remove();
        this.recreateDronControls();
    }
    SelectItemInCombo(cb, text) {
        for (let index = 0; index < cb.options.length; index++) if (cb.options[index].text === text) {
            cb.disabled = true; cb.selectedIndex = index; cb.disabled = false; return;
        }
    }
    dronSelect(dron) {
        if (dron === null) return;
        this.ui.tbDronName.value = dron.Name;
        setValue(this.ui.tbPosX, dron.Position.X); setValue(this.ui.tbPosY, dron.Position.Y); setValue(this.ui.tbPosR, dron.Rotation);
        const c = DronManager.FindControlOfDron(dron.ID, this.dronControls); c.Selected = true; c.SetImage();
        this.SelectItemInCombo(this.ui.cbPattern, dron.Pattern === null ? '-' : dron.Pattern.GetPatternName());
        this.SelectItemInCombo(this.ui.cbInk, dron.Ink === null ? '-' : dron.Ink.GetInkName());
        this.reprintSpecPanel(dron);
    }
    reprintSpecPanel(dron) {
        const panel = this.ui.panelSpec, panel2 = this.ui.panelSpec2;
        panel.replaceChildren(); panel.style.height = '0px';
        if (dron.Pattern !== null) dron.Pattern.DrawGUI(panel);
        panel2.replaceChildren(); panel2.style.height = '0px';
        const h = Number.parseFloat(panel.style.height);
        const top = 273 + h + (h > 0 ? 15 : 0); panel2.style.top = top + 'px';
        if (dron.Ink !== null) dron.Ink.DrawGUI(panel2);
        this.ui.panelProperties.firstElementChild.style.minHeight = (top + Number.parseFloat(panel2.style.height)) + 'px';
    }
    hierarchy_AfterSelect(n) {
        if (this.selectedDron !== null) {
            const lastCtrl = DronManager.FindControlOfDron(this.selectedDron.ID, this.dronControls);
            lastCtrl.Selected = false; lastCtrl.SetImage();
        }
        if (this.selectedNode) { this.selectedNode.row.classList.remove('selected'); this.selectedNode.row.tabIndex = -1; this.selectedNode.element.setAttribute('aria-selected', 'false'); }
        this.selectedNode = n;
        if (n) { n.row.classList.add('selected'); n.row.tabIndex = 0; n.element.setAttribute('aria-selected', 'true'); }
        if (n === null || n.id === 'ROOT') { this.ui.panelProperties.hidden = true; this.selectedDron = null; return; }
        this.ui.panelProperties.hidden = false;
        const d = DronManager.FindDronByID(n.id, this.dronsNoParent); this.selectedDron = d; this.dronSelect(d);
    }
    tbDronName_TextChanged() {
        if (this.selectedDron !== null && this.selectedNode !== null) {
            this.selectedDron.Name = this.ui.tbDronName.value; this.selectedNode.label.textContent = this.ui.tbDronName.value;
        }
    }
    ChangePos(dron, newPos) {
        dron.Position = newPos;
        const ctrl = DronManager.FindControlOfDron(dron.ID, this.dronControls); ctrl.ChangePos(dron.Position);
        for (const c of dron.Children) this.ChangeParentPos(c, ctrl.Location);
    }
    ChangeParentPos(c, newPos) {
        const ctrl = DronManager.FindControlOfDron(c.ID, this.dronControls);
        ctrl.ChangeParentPos({X: newPos.X + Math.trunc(ctrl.Width / 2), Y: newPos.Y + Math.trunc(ctrl.Height / 2)});
        for (const cc of c.Children) this.ChangeParentPos(cc, ctrl.Location);
    }
    getPatternByName(name) { return this.KnownPatterns.find(p => p.GetPatternName() === name)?.constructor || null; }
    getInkByName(name) { return this.KnownInks.find(i => i.GetInkName() === name)?.constructor || null; }
    cbPattern_SelectedIndexChanged() {
        if (this.selectedDron === null || this.ui.cbPattern.disabled) return;
        this.selectedDron.Pattern = this.ui.cbPattern.value === '-' ? null : new (this.getPatternByName(this.ui.cbPattern.value))();
        this.reprintSpecPanel(this.selectedDron);
    }
    cbInk_SelectedIndexChanged() {
        if (this.selectedDron === null || this.ui.cbInk.disabled) return;
        this.selectedDron.Ink = this.ui.cbInk.value === '-' ? null : new (this.getInkByName(this.ui.cbInk.value))();
        this.reprintSpecPanel(this.selectedDron);
    }
    EmulateModeOn() {
        this.emulating = true;
        this.ui.panelLeft.inert = true; this.ui.panelRight.inert = true; this.ui.programMenu.inert = true;
        this.ui.labelLeft.hidden = true; this.ui.labelRight.hidden = true;
        this.ui.panelLeftLock.hidden = false; this.ui.panelRightLock.hidden = false;
        for (const name of ['megaSettings','megaPlay','megaFast']) this.ui[name].hidden = true;
        this.ui.dronControls.hidden = true;
    }
    EmulateModeOff() {
        this.emulating = false;
        this.ui.panelLeft.inert = false; this.ui.panelRight.inert = false; this.ui.programMenu.inert = false;
        this.ui.labelLeft.hidden = false; this.ui.labelRight.hidden = false;
        this.ui.panelLeftLock.hidden = true; this.ui.panelRightLock.hidden = true;
        for (const name of ['megaSettings','megaPlay','megaFast']) this.ui[name].hidden = false;
        this.ui.dronControls.hidden = false;
    }
    Emulate(fast) {
        const bmap = new ImageData(Settings.canvasWidth, Settings.canvasHeight);
        const gr = new InkSurface(bmap, Settings.outputBackground);
        for (const d of this.dronsNoParent) this.ResetEmulDrone(d);
        if (fast) {
            for (let i = 0; i < Settings.numberOfSteps; i++) {
                this.DoStep(); this.DoDraw(gr); this.Refresh(bmap);
                this.ui.megaSave.hidden = false; this.ui.megaBack.hidden = false;
            }
        } else {
            this.slowdr_bmap = bmap; this.slowdr_gr = gr; this.slowdr_step = 0;
            this.drawTimer = setInterval(() => this.timerTick(), 10);
            this.ui.megaProc.textContent = '0%'; this.ui.megaProc.hidden = false; this.ui.megaCancel.hidden = false;
        }
    }
    async timerTick() {
        if (this.exceptionOpen || document.querySelector('dialog[open]')) return;
        try { this.drawTimer_Tick(); }
        catch (e) { this.exceptionOpen = true; await ShowException(e); this.exceptionOpen = false; }
    }
    Refresh(bmap) {
        const canvas = this.ui.drawing;
        const ctx = canvas.getContext('2d');
        ctx.putImageData(bmap, 0, 0);
        canvas.hidden = false;
    }
    drawTimer_Tick() {
        for (let i = 0; i < Settings.drawSpeed; i++) {
            if (this.slowdr_step >= Settings.numberOfSteps) {
                clearInterval(this.drawTimer); this.drawTimer = null; this.Refresh(this.slowdr_bmap);
                this.ui.megaSave.hidden = false; this.ui.megaBack.hidden = false;
                this.ui.megaProc.hidden = true; this.ui.megaCancel.hidden = true; return;
            }
            this.DoStep(); this.DoDraw(this.slowdr_gr); this.slowdr_step++;
            const pr = Math.trunc(Math.imul(this.slowdr_step, 100) / Settings.numberOfSteps);
            this.ui.megaProc.textContent = pr + '%';
        }
        this.Refresh(this.slowdr_bmap);
    }
    ResetEmulDrone(d) {
        const ctrl = DronManager.FindControlOfDron(d.ID, this.dronControls);
        d.ResetEmulation({X: ctrl.Location.X + Math.trunc(ctrl.Width / 2), Y: ctrl.Location.Y + Math.trunc(ctrl.Height / 2)}, d.Rotation);
        if (d.Pattern !== null) d.Pattern.Reset();
        if (d.Ink !== null) d.Ink.Reset();
        for (const c of d.Children) this.ResetEmulDrone(c);
    }
    DoStep() { for (const d of this.dronsNoParent) this.DoStepOfDrone(d); }
    DoStepOfDrone(d) { if (d.Pattern !== null) d.Pattern.DoStep(d); for (const c of d.Children) this.DoStepOfDrone(c); }
    DoDraw(gr) { for (const d of this.dronsNoParent) this.DoDrawOfDrone(d, gr); }
    DoDrawOfDrone(d, gr) { if (d.Ink !== null) d.Ink.DoStep(d, gr); for (const c of d.Children) this.DoDrawOfDrone(c, gr); }
    oAplikaciToolStripMenuItem_Click() {
        return MessageBox('Dron Draw 1.0\n\nAutor: Bc. Lukáš Horký (xhorky21)\nFIT VUT v Brně\nKurz: Výtvarná informatika\n2017 / 2018', 'O aplikaci');
    }
    async DoSettings() {
        const f = new FormSettings();
        if (await f.ShowDialog()) {
            this.ui.canvasPicture.style.backgroundColor = Settings.outputBackground;
            this.ui.canvasPicture.style.width = Settings.canvasWidth + 'px'; this.ui.canvasPicture.style.height = Settings.canvasHeight + 'px';
            this.ui.drawing.width = Settings.canvasWidth; this.ui.drawing.height = Settings.canvasHeight;
            this.ui.canvasAll.style.width = (Settings.canvasWidth + 40) + 'px'; this.ui.canvasAll.style.height = (Settings.canvasHeight + 40) + 'px';
            this.recreateDronControls(); this.dronSelect(this.selectedDron);
        }
    }
    async megaSave_Click() {
        if (document.getElementById('saveFileName')) return;
        const content = document.createElement('div'); content.className = 'saveContent lightGUI';
        const title = 'Uložení výsledku';
        const label = document.createElement('label'); label.textContent = 'Název souboru:'; label.htmlFor = 'saveFileName';
        const input = document.createElement('input'); input.type = 'text'; input.id = 'saveFileName'; input.value = this.saveFileName;
        const filter = document.createElement('select'); filter.setAttribute('aria-label', 'Typ souboru'); filter.add(new Option('Výsledný obrázek', '.png'));
        const destination = document.createElement('div'); destination.className = 'saveDestination';
        const folder = document.createElement('output'); folder.setAttribute('aria-label', 'Uložit do');
        const choose = document.createElement('button'); choose.type = 'button'; choose.textContent = 'Vybrat složku…';
        const downloads = document.createElement('button'); downloads.type = 'button'; downloads.textContent = 'Použít stažené soubory';
        destination.append(folder, choose, downloads);
        const showFolder = () => {
            const selected = this.saveFolder;
            folder.value = selected ? [selected.root.name, ...selected.path].join('/') : 'Stažené soubory';
            downloads.hidden = !selected;
        };
        if (typeof window.showDirectoryPicker === 'function') content.append(destination);
        showFolder();
        content.append(label, input, filter);
        let dialog, approve, cancel, close;
        let busy = false, writing = false;
        const setBusy = value => { busy = approve.disabled = choose.disabled = downloads.disabled = input.disabled = value; };
        const restoreDraft = () => {
            if (dialog.open) { input.focus(); input.select(); }
        };
        choose.onclick = async () => {
            setBusy(true);
            try {
                const root = await window.showDirectoryPicker({id:'drondraw-output', mode:'readwrite'});
                if (dialog.open) { this.saveFolder = {root, path:[]}; showFolder(); }
            } catch (error) {
                if (dialog.open && error.name !== 'AbortError') await MessageBox(error.message, title);
            } finally { setBusy(false); restoreDraft(); }
        };
        downloads.onclick = () => { this.saveFolder = null; showFolder(); restoreDraft(); };
        const pending = modal(title, content, [{
            text: 'Uložit',
            submit: async () => {
                if (busy) return;
                const draft = input.value;
                const target = dronSaveName(draft);
                if (!target) {
                    await MessageBox(draft + '\nThe file name is not valid.', title);
                    restoreDraft();
                    return;
                }
                setBusy(true);
                try {
                    const local = this.saveFolder && await dronLocalSaveTarget(this.saveFolder, draft, target.output);
                    if (!dialog.open) return;
                    const existing = local ? local.entry?.name : this.savedNames.has(target.prompt.toLowerCase()) && target.prompt;
                    if (existing) {
                        const warning = existing + ' already exists.\nDo you want to replace it?';
                        const replace = await modal('Confirm Save As', warning,
                            [{text: 'Yes', value: true}, {text: 'No', value: false, focus: true}]);
                        if (!replace) return;
                    }
                    const canvas = this.ui.drawing;
                    const image = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
                    const blob = encodeMemoryBmpPNG(image);
                    if (local) {
                        writing = cancel.disabled = close.disabled = true;
                        const entry = local.entry ?? await local.directory.getFileHandle(target.output, {create:true});
                        await blob.stream().pipeTo(await entry.createWritable());
                        this.saveFolder = local.folder;
                    }
                    return {name:target.output, download:local ? null : blob};
                } catch (error) {
                    if (dialog.open) await MessageBox(target.output + '\n' + error.message, title);
                } finally {
                    writing = cancel.disabled = close.disabled = false;
                    setBusy(false); restoreDraft();
                }
            }
        }, {text: 'Storno', value: false}]);
        dialog = input.closest('dialog');
        [approve, cancel] = dialog.querySelectorAll('footer button');
        close = dialog.querySelector('header button');
        dialog.addEventListener('cancel', event => {
            if (writing) { event.preventDefault(); event.stopImmediatePropagation(); }
        }, {capture:true});
        input.focus(); input.select();
        input.addEventListener('keydown', event => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            approve.click();
        });
        const result = await pending;
        this.ui.megaSave.focus();
        if (!result) return;
        const {name, download} = result;
        this.saveFileName = dronSaveDraft(name);
        if (!download) return;
        this.savedNames.add(name.toLowerCase());
        const url = URL.createObjectURL(download), a = document.createElement('a'); a.href = url; a.download = name;
        a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    megaBack_Click() {
        this.ui.megaSave.hidden = true; this.ui.megaBack.hidden = true; this.ui.drawing.hidden = true; this.EmulateModeOff();
    }
    megaCancel_Click() {
        clearInterval(this.drawTimer); this.drawTimer = null;
        this.ui.megaProc.hidden = true; this.ui.megaCancel.hidden = true; this.ui.drawing.hidden = true; this.EmulateModeOff();
    }
    async novýVýkresToolStripMenuItem_Click() {
        if (await MessageBox('Opravdu si přejete zahodit tento výkres a začít znovu?', 'Dotaz', true)) {
            this.selectedDron = null; this.selectedNode = null; this.dronsNoParent = []; this.dronControls = []; this.ui.dronControls.replaceChildren();
            this.recreateHierarchy(); this.recreateDronControls(); this.dronCounter = 0;
        }
    }
    async zavřítAplikaciToolStripMenuItem_Click() {
        if (await MessageBox('Opravdu si přejete zavřít tuto úžasnou aplikaci?', 'Dotaz', true)) {
            clearInterval(this.drawTimer); this.ui.application.hidden = true;
        }
    }
}
