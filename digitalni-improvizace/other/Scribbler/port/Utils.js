export class Utils {
    static jpeg = 'jpeg'; static jpg = 'jpg'; static gif = 'gif';
    static tiff = 'tiff'; static tif = 'tif'; static png = 'png';
    static getExtension(f) {
        const s = String(f).split(/[\\/]/).pop(), i = s.lastIndexOf('.');
        return i > 0 && i < s.length - 1 ? s.substring(i + 1).toLowerCase() : null;
    }
}
