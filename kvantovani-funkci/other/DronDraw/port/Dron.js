export class Dron {
    constructor(id, name = 'Nový dron') {
        this.ID = id;
        this.Name = name;
        this.Position = {X: 0, Y: 0};
        this.Rotation = 0;
        this.Pattern = null;
        this.Ink = null;
        this.Children = [];
        this.ResetEmulation({X: 0, Y: 0}, 0);
    }
    ResetEmulation(CtrlPosition, CtrlRotation) {
        this.Emul_Position_X = CtrlPosition.X;
        this.Emul_Position_Y = CtrlPosition.Y;
        this.Emul_Rotation = CtrlRotation;
        this.Emul_Position_X_Last = this.Emul_Position_X;
        this.Emul_Position_Y_Last = this.Emul_Position_Y;
        this.Emul_Rotation_Last = this.Emul_Rotation;
    }
}
export const DronManager = {
    ParentOfLastFound: null,
    FindDronByID(id, collection) {
        for (const d of collection) {
            if (d.ID === id) { this.ParentOfLastFound = null; return d; }
            const r = this.FindDronByID(id, d.Children);
            if (r !== null) { this.ParentOfLastFound = d; return r; }
        }
        this.ParentOfLastFound = null;
        return null;
    },
    FindControlOfDron(id, collection) { return collection.find(d => d.ID === id) || null; }
};
