// Form1.cs: edge-detection methods, in original order. Pixels use GDI+ BGRA order.
import { Bitmap, Color, Font, Random, Graphics, cInt, f32, ConvertToInt32, Substring } from './gdi.js';
function copyDrawnBitmap(image) {
    const copy = Bitmap.Copy(image);
    // new Bitmap(Image) draws onto a transparent surface. The draw rounds
    // into premultiplied bytes, then uses a truncated reciprocal on readout.
    for (let i=0; i<copy.data.length; i+=4) {
        const alpha=copy.data[i+3];
        if (alpha===255) continue;
        if (!alpha) { copy.data.fill(0,i,i+3); continue; }
        const reciprocal=Math.floor(255*65536/alpha);
        for(let channel=i;channel<i+3;channel++){
            const premultiplied=Math.floor((copy.data[channel]*alpha+127)/255);
            copy.data[channel]=(premultiplied*reciprocal)>>>16;
        }
    }
    return copy;
}
export class Form1 {
    constructor() {
        this.barvaa = Color.Black; this.barvaaa = Color.White; this.fontt = new Font('Arial', 10);
        this.trackBar1 = {Value: 5};
        this.checkBox1 = {Checked: false}; this.checkBox2 = {Checked: false}; this.checkBox3 = {Checked: false};
        this.trackBar3 = {Value: 40}; this.trackBar4 = {Value: 0}; this.trackBar5 = {Value: 140};
    }
    cantoimg() { return this.CannyEdgeImageF; }
    Canny(pom) {
        this.W = pom.Width; this.H = pom.Height;
        this.gradient = Array.from({length: this.W}, () => new Float64Array(this.H));
        this.edgeDir = Array.from({length: this.W}, () => new Int32Array(this.H));
        const bmp = copyDrawnBitmap(pom);
        this.SourceImage = bmp.data;
        this.GreyScaleImage = this.RGBtoGreyScale(bmp.data, this.W, this.H);
        this.GaussianMask(this.GreyScaleImage);
        this.SobelMask(this.GaussImage);
        this.NonMaxim(this.SobelImage);
        bmp.data.set(this.NonMaxi);
        this.CannyEdgeImageF = copyDrawnBitmap(bmp);
        bmp.Dispose();
        return copyDrawnBitmap(this.CannyEdgeImageF);
    }
    RGBtoGreyScale(pom, W, H) {
            let i, j, GreyScale;
            let iOffset;
            let Pole = new Uint8Array(pom.length);
            for (i = 0; i < W; i++)
            {
                for (j = 0; j < H; j++)
                {
                    iOffset = (j * 4 * W + i * 4);
                    GreyScale = cInt(0.299 * pom[iOffset + 2] + 0.587 * pom[iOffset + 1] + 0.114 * pom[iOffset]);
                    Pole[iOffset] = Pole[iOffset + 1] = Pole[iOffset + 2] = cInt(GreyScale);
                    Pole[iOffset + 3] = pom[iOffset + 3];
                }
            }
            return Pole;
        
    }
    GaussianMask(MyImage) {
            let iOffset;
            let row, col;
            let i;
            let rowOffset;
            let colOffset;
            let rowTotal = 0;
            let colTotal = 0;
            let gaussianMask = Array.from({length: 5}, () => new Float64Array(5));
            let Height = this.H;
            let Width = this.W;
            let newPixel = 0;
            let StandartDeviation = this.trackBar5.Value / 100.0;   
            let deviation = StandartDeviation;
            let deviationpow = deviation * deviation;
            let Gauss_coef = 1.0 / (2.0 * Math.PI * deviationpow);
            let Gauss_coefMul = 159.0;
            let Gauss_coefMul_pom = 0;
            this.GaussImage = new Uint8Array(MyImage.length);
            gaussianMask[0][ 0] = 2; gaussianMask[0][ 1] = 4; gaussianMask[0][ 2] = 5; gaussianMask[0][ 3] = 4; gaussianMask[0][ 4] = 2;
            gaussianMask[1][ 0] = 4; gaussianMask[1][ 1] = 9; gaussianMask[1][ 2] = 12; gaussianMask[1][ 3] = 9; gaussianMask[1][ 4] = 4;
            gaussianMask[2][ 0] = 5; gaussianMask[2][ 1] = 12; gaussianMask[2][ 2] = 15; gaussianMask[2][ 3] = 12; gaussianMask[2][ 4] = 2;
            gaussianMask[3][ 0] = 4; gaussianMask[3][ 1] = 9; gaussianMask[3][ 2] = 12; gaussianMask[3][ 3] = 9; gaussianMask[3][ 4] = 4;
            gaussianMask[4][ 0] = 2; gaussianMask[4][ 1] = 4; gaussianMask[4][ 2] = 5; gaussianMask[4][ 3] = 4; gaussianMask[4][ 4] = 2;
            for (let we = -2; we <= 2; we++)
                for (let wee = -2; wee <= 2; wee++)
                {
                    gaussianMask[2 + we][ 2 + wee] = Gauss_coefMul * Gauss_coef * Math.exp(-((we * we + wee * wee) / (2.0 * deviationpow)));
                    Gauss_coefMul_pom += gaussianMask[2 + we][ 2 + wee];
                }
            Gauss_coefMul = Gauss_coefMul_pom;
            for (row = 0; row < Width ; row++)
            {
                for (col = 0; col < Height ; col++)
                {
                    newPixel = 0;
                    for (rowOffset = -2; rowOffset <= 2; rowOffset++)
                    {
                        for (colOffset = -2; colOffset <= 2; colOffset++)
                        {
                            rowTotal = row + rowOffset;
                            colTotal = col + colOffset;
                            if (rowTotal < 0) rowTotal = 0;
                            if (colTotal < 0) colTotal = 0;
                            if (rowTotal >= Width) rowTotal = Width-1;
                            if (colTotal >= Height) colTotal = Height - 1;                            
                            iOffset = (colTotal * 4 * this.W + rowTotal * 4);
                            newPixel += cInt(MyImage[iOffset] * gaussianMask[2 + rowOffset][ 2 + colOffset]);
                        }
                    }
                    i = (col * 4 * this.W + row * 4);
                    this.GaussImage[i] = this.GaussImage[i + 1] = this.GaussImage[i + 2] = cInt(newPixel / Gauss_coefMul);
                    this.GaussImage[i + 3] = MyImage[i + 3];
                }
            }
        
    }
    SobelMask(MyImage) {
            let Gx, Gy;
            let i;
            let iOffset;
            let Height = this.H;
            let Width = this.W;
            let row, col;
            let rowOffset;
            let colOffset;
            let rowTotal = 0;
            let colTotal = 0;
            let newAngle;
            let thisAngle;
            let GxMask = Array.from({length: 3}, () => new Int32Array(3));
            let GyMask = Array.from({length: 3}, () => new Int32Array(3));
            this.SobelImage = new Uint8Array(MyImage.length);
            let upperThreshold = this.trackBar3.Value;   
            let lowerThreshold = this.trackBar4.Value;   
            let StandartDeviation = this.trackBar5.Value / 100.0;   
            GxMask[0][ 0] = -1; GxMask[0][ 1] = 0; GxMask[0][ 2] = 1;
            GxMask[1][ 0] = -2; GxMask[1][ 1] = 0; GxMask[1][ 2] = 2;
            GxMask[2][ 0] = -1; GxMask[2][ 1] = 0; GxMask[2][ 2] = 1;
            GyMask[0][ 0] = 1; GyMask[0][ 1] = 2; GyMask[0][ 2] = 1;
            GyMask[1][ 0] = 0; GyMask[1][ 1] = 0; GyMask[1][ 2] = 0;
            GyMask[2][ 0] = -1; GyMask[2][ 1] = -2; GyMask[2][ 2] = -1;
            for (row = 0; row < MyImage.length; row++) this.SobelImage[row] = MyImage[row];
            for (row = 0; row < Width; row++)
            {
                for (col = 0; col < Height; col++)
                {
                    this.edgeDir[row][ col] = 0;
                }
            }
            for (row = 1; row < Width - 1; row++)
            {
                for (col = 1; col < Height - 1; col++)
                {
                    Gx = 0;
                    Gy = 0;
                    for (rowOffset = -1; rowOffset <= 1; rowOffset++)
                    {
                        for (colOffset = -1; colOffset <= 1; colOffset++)
                        {
                            rowTotal = row + rowOffset;
                            colTotal = col + colOffset;
                            iOffset = (colTotal * 4 * this.W + rowTotal * 4);
                            Gx += cInt(MyImage[iOffset]) * cInt(GxMask[rowOffset + 1][ colOffset + 1]);
                            Gy += cInt(MyImage[iOffset]) * cInt(GyMask[rowOffset + 1][ colOffset + 1]);
                        }
                    }
                    this.gradient[row][ col] = Math.sqrt((Gx * Gx + Gy * Gy));
                    thisAngle = (Math.atan2(Gx, Gy) / 3.14159) * 180.0;
                    newAngle = 0;
                    if (((thisAngle < 22.5) && (thisAngle > -22.5)) || (thisAngle > 157.5) || (thisAngle < -157.5)) newAngle = 0;
                    if (((thisAngle > 22.5) && (thisAngle < 67.5)) || ((thisAngle < -112.5) && (thisAngle > -157.5))) newAngle = 45;
                    if (((thisAngle > 67.5) && (thisAngle < 112.5)) || ((thisAngle < -67.5) && (thisAngle > -112.5))) newAngle = 90;
                    if (((thisAngle > 112.5) && (thisAngle < 157.5)) || ((thisAngle < -22.5) && (thisAngle > -67.5))) newAngle = 135;
                    this.edgeDir[row][ col] = newAngle;
                }
            }
            for (row = 1; row < Width - 1; row++)
            {
                for (col = 1; col < Height - 1; col++)
                {
                    if (this.gradient[row][ col] > upperThreshold)
                    {
                        switch (this.edgeDir[row][ col])
                        {
                            case 0:
                                this.findEdge(0, 1, row, col, 0, lowerThreshold);
                                break;
                            case 45:
                                this.findEdge(1, 1, row, col, 45, lowerThreshold);
                                break;
                            case 90:
                                this.findEdge(1, 0, row, col, 90, lowerThreshold);
                                break;
                            case 135:
                                this.findEdge(1, -1, row, col, 135, lowerThreshold);
                                break;
                            default:
                                i = (col * 4 * this.W + 4 * row);
                                this.SobelImage[i] = this.SobelImage[i + 1] = this.SobelImage[i + 2] = 0;
                                break;
                        }
                    }
                    else
                    {
                        i = (col * 4 * this.W + 4 * row);
                        this.SobelImage[i] = this.SobelImage[i + 1] = this.SobelImage[i + 2] = 0;
                    }
                }
            }
        
    }
    NonMaxim(MyImage) {
            let i;
            let Height = this.H;
            let Width = this.W;
            let iOffset;
            let row, col;
            let upperThreshold = this.trackBar3.Value;   
            let lowerThreshold = this.trackBar4.Value;   
            this.NonMaxi = new Uint8Array(MyImage.length);
            for (row = 0; row < MyImage.length; row++) this.NonMaxi[row] = MyImage[row];
            for (row = 0; row < Width; row++)
            {
                for (col = 0; col < Height; col++)
                {
                    i = (col * 4 * this.W + 4 * row);
                    if (((this.NonMaxi[i] != 255) && (this.NonMaxi[i] != 0)))
                        this.NonMaxi[i] = this.NonMaxi[i + 1] = this.NonMaxi[i + 2] = 0;
                }
            }
            for (row = 1; row < Width - 1; row++)
            {
                for (col = 1; col < Height - 1; col++)
                {
                    i = (col * 4 * this.W + 4 * row);
                    if (this.NonMaxi[i] == 255)
                    {
                        switch (this.edgeDir[row][ col])
                        {
                            case 0:
                                this.suppressNonMax(1, 0, row, col, 0, lowerThreshold);
                                break;
                            case 45:
                                this.suppressNonMax(1, -1, row, col, 45, lowerThreshold);
                                break;
                            case 90:
                                this.suppressNonMax(0, 1, row, col, 90, lowerThreshold);
                                break;
                            case 135:
                                this.suppressNonMax(1, 1, row, col, 135, lowerThreshold);
                                break;
                            default:
                                break;
                        }
                    }
                }
            }
        
    }
    findEdge(rowShift, colShift, row, col, dir, lowerThreshold) {
            let newRow = 0;
            let newCol = 0;
            let edgeEnd = false;
            let i;
            if (colShift < 0)
            {
                if (col > 0)
                    newCol = col + colShift;
                else
                    edgeEnd = true;
            }
            else if (col < this.H - 1)
            {
                newCol = col + colShift;
            }
            else
                edgeEnd = true;
            if (rowShift < 0)
            {
                if (row > 0)
                    newRow = row + rowShift;
                else
                    edgeEnd = true;
            }
            else if (row < this.W - 1)
            {
                newRow = row + rowShift;
            }
            else
                edgeEnd = true;
            while ((this.edgeDir[newRow][ newCol] == dir) && !edgeEnd && (this.gradient[newRow][ newCol] > lowerThreshold))
            {
                i = (newCol * 4 * this.W + 4 * newRow);
                this.SobelImage[i] = this.SobelImage[i + 1] = this.SobelImage[i + 2] = 255;
                if (colShift < 0)
                {
                    if (newCol > 0)
                        newCol = newCol + colShift;
                    else
                        edgeEnd = true;
                }
                else if (newCol < this.H - 1)
                {
                    newCol = newCol + colShift;
                }
                else
                    edgeEnd = true;
                if (rowShift < 0)
                {
                    if (newRow > 0)
                        newRow = newRow + rowShift;
                    else
                        edgeEnd = true;
                }
                else if (newRow < this.W - 1)
                {
                    newRow = newRow + rowShift;
                }
                else
                    edgeEnd = true;
            }
        
    }
    suppressNonMax(rowShift, colShift, row, col, dir, lowerThreshold) {
            let newRow = 0;
            let newCol = 0;
            let edgeEnd = false;
            let nonMax = Array.from({length: 320}, () => new Float64Array(3));
            let pixelCount = 0;
            let count;
            let max = new Int32Array(3);
            let i;
            if (colShift < 0)
            {
                if (col > 0)
                    newCol = col + colShift;
                else
                    edgeEnd = true;
            }
            else if (col < this.H - 1)
            {
                newCol = col + colShift;
            }
            else
                edgeEnd = true;
            if (rowShift < 0)
            {
                if (row > 0)
                    newRow = row + rowShift;
                else
                    edgeEnd = true;
            }
            else if (row < this.W - 1)
            {
                newRow = row + rowShift;
            }
            else
                edgeEnd = true;
            i = (newCol * 4 * this.W + 4 * newRow);
            while ((this.edgeDir[newRow][ newCol] == dir) && !edgeEnd && (this.NonMaxi[i] == 255))
            {
                if (colShift < 0)
                {
                    if (newCol > 0)
                        newCol = newCol + colShift;
                    else
                        edgeEnd = true;
                }
                else if (newCol < this.H - 1)
                {
                    newCol = newCol + colShift;
                }
                else
                    edgeEnd = true;
                if (rowShift < 0)
                {
                    if (newRow > 0)
                        newRow = newRow + rowShift;
                    else
                        edgeEnd = true;
                }
                else if (newRow < this.W - 1)
                {
                    newRow = newRow + rowShift;
                }
                else
                    edgeEnd = true;
                if (pixelCount >= 320) throw new Error('Index was outside the bounds of the array.');
                nonMax[pixelCount][ 0] = newRow;
                nonMax[pixelCount][ 1] = newCol;
                nonMax[pixelCount][ 2] = this.gradient[newRow][ newCol];
                pixelCount++;
                i = (newCol * 4 * this.W + 4 * newRow);
            }
            edgeEnd = false;
            colShift *= -1;
            rowShift *= -1;
            if (colShift < 0)
            {
                if (col > 0)
                    newCol = col + colShift;
                else
                    edgeEnd = true;
            }
            else if (col < this.H - 1)
            {
                newCol = col + colShift;
            }
            else
                edgeEnd = true;
            if (rowShift < 0)
            {
                if (row > 0)
                    newRow = row + rowShift;
                else
                    edgeEnd = true;
            }
            else if (row < this.W - 1)
            {
                newRow = row + rowShift;
            }
            else
                edgeEnd = true;
            i = (newCol * 4 * this.W + 4 * newRow);
            max[0] = 0;
            max[1] = 0;
            max[2] = 0;
            for (count = 0; count < pixelCount; count++)
            {
                if (nonMax[count][ 2] > max[2])
                {
                    max[0] = cInt(nonMax[count][ 0]);
                    max[1] = cInt(nonMax[count][ 1]);
                    max[2] = cInt(nonMax[count][ 2]);
                }
            }
            for (count = 0; count < pixelCount; count++)
            {
                i = (nonMax[count][ 1] * 4 * this.W + 4 * nonMax[count][ 0]);
                this.NonMaxi[i] = this.NonMaxi[i + 1] = this.NonMaxi[i + 2] = 0;
            }
        
    }

    button2_Click(random = new Random(), drawString, progress = () => {}) {
        const Width = this.Image.Width, Height = this.Image.Height;
        let aaaa = new Bitmap(Width, Height);
        this.stav = '0%';
        this.Image.Dispose();
        if (this.checkBox3.Checked) {
            this.BackColor = Color.Gray;
            aaaa = Bitmap.Copy(this.Source);
        } else {
            this.BackColor = this.barvaaa;
            for (let k = 0; k < aaaa.data.length; k += 4) {
                aaaa.data[k + 3] = 255; aaaa.data[k + 2] = this.barvaaa.R;
                aaaa.data[k + 1] = this.barvaaa.G; aaaa.data[k] = this.barvaaa.B;
            }
        }
        const newGraphics = drawString || new Graphics(aaaa);
        const ColorAut = this.checkBox1.Checked;
        const bmp = Bitmap.Copy(this.Source), rgbValues = bmp.data;
        random.Next(1, 25);
        let kkk = 'A';
        const www = this.fontt;
        let qqq = this.barvaa, poc = 0, celk = f32(0), stavpom = f32(100.0 / f32(Width));
        for (let i = 0; i < Width; i++) {
            for (let j = 0; j < Height; j++) {
                const velikost = i * 4 + Width * j * 4;
                poc += this.NonMaxi[velikost] == 255 ? 1 : 0;
                if (this.NonMaxi[velikost] == 255 && poc % this.trackBar1.Value == 0) {
                    switch (random.Next(1, 3)) {
                        case 1: kkk = random.Next(0, 9).toString(); break;
                        case 2: kkk = String.fromCharCode(random.Next(65, 90)); break;
                        case 3: kkk = String.fromCharCode(random.Next(97, 122)); break;
                    }
                    if (ColorAut) qqq = Color.FromArgb(255, rgbValues[velikost + 2], rgbValues[velikost + 1], rgbValues[velikost]);
                    const pos1 = f32(www.Size / 2), pos2 = f32(www.Size / 4);
                    const pos3 = f32(Math.sqrt(f32(f32(pos1 * pos1) + f32(pos2 * pos2))));
                    const pos4 = f32(f32(f32(Math.PI) / 4) + f32(Math.atan(f32(pos2 / pos1))));
                    const pos5 = f32(f32(Math.sin(pos4)) * pos3), pos6 = f32(f32(Math.cos(pos4)) * pos3);
                    let tx = f32(i - pos2), ty = f32(j - pos1);
                    const dir = this.edgeDir[i][j];
                    if (this.checkBox2.Checked) {
                        if (dir == 45) { tx = f32(i - pos6); ty = f32(j - pos5); }
                        else if (dir == 90) { tx = f32(i + pos1); ty = f32(j + pos2); }
                        else if (dir == 135) { tx = f32(i - pos6); ty = f32(j + pos5); }
                    }
                    newGraphics.TranslateTransform(tx, ty);
                    if (this.checkBox2.Checked) newGraphics.RotateTransform(-dir);
                    newGraphics.DrawString(kkk, www, qqq, -pos2, -pos1);
                    if (this.checkBox2.Checked) newGraphics.RotateTransform(dir);
                    newGraphics.TranslateTransform(-tx, -ty);
                }
            }
            celk = f32(celk + stavpom);
            this.stav = cInt(celk) + '%'; progress(this.stav);
        }
        newGraphics.DrawImageSelf();
        this.Image = drawString ? aaaa : newGraphics.bitmap();
        bmp.Dispose();
        return this.Image;
    }
    button3_Click() {
        const aa = copyDrawnBitmap(this.Image); this.stav = '0%'; this.Image.Dispose();
        this.Image = this.Canny(aa); aa.Dispose();
    }
    button7_Click() {
        if (this.Image) this.Image.Dispose();
        this.Image = copyDrawnBitmap(this.Source);
    }
    button6_Click() {
        this.trackBar5.Value = 140; this.trackBar3.Value = 40; this.trackBar4.Value = 0;
    }
    button1_Click_1() {
        this.trackBar1.Value = 5;
        this.checkBox1.Checked = this.checkBox2.Checked = this.checkBox3.Checked = false;
        this.barvaa = Color.Black; this.barvaaa = Color.White;
        this.fontt = new Font('[FontFamily: Name=Courier New]', 10);
    }
    SaveParameters() {
        if (this.path2 == null) throw new Error('Object reference not set to an instance of an object.');
        const style = new Map([[1, 1], [2, 2], [0, 3], [8, 4], [4, 5]]).get(this.fontt.Style) || 3;
        return [this.trackBar5.Value, this.trackBar3.Value, this.trackBar4.Value, this.trackBar1.Value,
            +this.checkBox1.Checked, +this.checkBox2.Checked, +this.checkBox3.Checked,
            this.barvaa.R, this.barvaa.G, this.barvaa.B, this.barvaaa.R, this.barvaaa.G, this.barvaaa.B,
            this.fontt.FontFamilyToString(), cInt(this.fontt.Size), style, this.path2].join('\r\n') + '\r\n\r\n';
    }
    async LoadParameters(myString, loadImage, message) {
        function* lines() {
            let remaining = myString;
            while (true) {
                yield Substring(remaining, 0, remaining.indexOf('\r'));
                remaining = Substring(remaining, remaining.indexOf('\r') + 2);
            }
        }
        // Advance after assignment; the original never advances past the image-reference line.
        const parameters = lines(), read = () => parameters.next().value;
        for (const name of ['trackBar5', 'trackBar3', 'trackBar4', 'trackBar1']) {
            this[name].Value = trackValue(name, ConvertToInt32(read()));
        }
        this.checkBox1.Checked = ConvertToInt32(read()) == 1;
        this.checkBox2.Checked = ConvertToInt32(read()) == 1;
        this.checkBox3.Checked = ConvertToInt32(read()) == 1;
        const R1 = ConvertToInt32(read()), G1 = ConvertToInt32(read()), B1 = ConvertToInt32(read());
        const R2 = ConvertToInt32(read()), G2 = ConvertToInt32(read()), B2 = ConvertToInt32(read());
        const aaa = read(), FSize = (1 + ConvertToInt32(read())) | 0, cislo = ConvertToInt32(read()), wert = read();
        try {
            if (this.Image) this.Image.Dispose();
            if (this.Source) this.Source.Dispose();
            this.Image = await loadImage(wert); this.Source = Bitmap.Copy(this.Image); this.path = wert;
        } catch (ex) { await message(ex.message + ' CHYBA NAČÍTÁNÍ PARAMETRŮ.'); }
        this.barvaa = Color.FromArgb(255, R1, G1, B1);
        this.barvaaa = Color.FromArgb(255, R2, G2, B2);
        const aaaRR = Substring(aaa, aaa.indexOf('=') + 1, aaa.length - aaa.indexOf('=') - 2);
        const style = new Map([[1, 1], [2, 2], [3, 0], [4, 8], [5, 4]]).get(cislo) || 0;
        this.fontt = new Font(aaaRR, FSize, style);
    }
}
export function trackValue(name, value) {
    const min = name == 'trackBar1' ? 1 : 0, max = name == 'trackBar1' ? 100 : name == 'trackBar5' ? 400 : 255;
    if (value < min || value > max) throw new Error(`Value of '${value}' is not valid for 'Value'. 'Value' should be between 'Minimum' and 'Maximum'.\r\nParameter name: Value`);
    return value;
}
