import {decodePngAlpha as decodeStraightAlpha} from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';

export const decodePngAlpha=buffer=>decodeStraightAlpha(buffer,{allow16Bit:true});
