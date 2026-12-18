function coverageIndex(view, offset, glyph) {
    const format = view.getUint16(offset);
    if (format !== 1 && format !== 2) return -1;
    const count = view.getUint16(offset+2);
    for (let i=0;i<count;i++) {
        const row = offset+4+i*(format === 1 ? 2 : 6);
        const start = view.getUint16(row);
        if (glyph < start) return -1;
        if (format === 1 && glyph === start) return i;
        if (format === 2 && glyph <= view.getUint16(row+2))
            return view.getUint16(row+4)+glyph-start;
    }
    return -1;
}

function anchor(view, array, position, glyph) {
    const relative = view.getUint16(position);
    if (!relative) return null;
    const offset = array+relative, format = view.getUint16(offset);
    if (format !== 1 && format !== 2) return null;
    return {glyph,x:view.getInt16(offset+2),y:-view.getInt16(offset+4),
        point:format === 2 ? view.getUint16(offset+6) : undefined};
}

// Inspect the mark-to-base and mark-to-mark tables of the bundled fonts.
// HarfBuzz's positioned glyphs identify the attachment being used.
export function readMarkAnchors(bytes) {
    const file = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let view;
    for (let i=0;i<file.getUint16(4);i++) {
        const row = 12+16*i;
        if (file.getUint32(row) === 0x47504f53) {
            view = new DataView(bytes.buffer,bytes.byteOffset+file.getUint32(row+8),file.getUint32(row+12));
            break;
        }
    }
    if (!view) return () => [];
    const list = view.getUint16(8), subtables = [];
    for (let i=0;i<view.getUint16(list);i++) {
        const lookup = list+view.getUint16(list+2+2*i);
        for (let j=0;j<view.getUint16(lookup+4);j++) {
            let type = view.getUint16(lookup), offset = lookup+view.getUint16(lookup+6+2*j);
            if (type === 9 && view.getUint16(offset) === 1) {
                type = view.getUint16(offset+2);
                offset += view.getUint32(offset+4);
            }
            if ((type === 4 || type === 6) && view.getUint16(offset) === 1)
                subtables.push({type,offset});
        }
    }

    return (baseGlyph,markGlyph,baseIsMark) => {
        const pairs = [];
        for (const {type,offset} of subtables) {
            if ((type === 6) !== baseIsMark) continue;
            const markIndex = coverageIndex(view,offset+view.getUint16(offset+2),markGlyph);
            const baseIndex = coverageIndex(view,offset+view.getUint16(offset+4),baseGlyph);
            if (markIndex < 0 || baseIndex < 0) continue;
            const classes = view.getUint16(offset+6);
            const marks = offset+view.getUint16(offset+8), bases = offset+view.getUint16(offset+10);
            const markRecord = marks+2+4*markIndex;
            const markClass = view.getUint16(markRecord);
            if (markClass >= classes) continue;
            const base = anchor(view,bases,bases+2+2*(baseIndex*classes+markClass),baseGlyph);
            const mark = anchor(view,marks,markRecord+2,markGlyph);
            if (base && mark) pairs.push({base,mark});
        }
        return pairs;
    };
}
