import {FillLine} from './FillLine.mjs';
onmessage=e=>postMessage(new FillLine(e.data.Start,e.data.End,e.data.Real).getPoints());
