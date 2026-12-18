// aboutWindow.h: the original 305 × 175 client area and labels.
const labels = [
  {
    "x": 84,
    "y": 52,
    "text": "1.0",
    "bold": false,
    "size": 11
  },
  {
    "x": 3,
    "y": 52,
    "text": "Version:",
    "bold": true,
    "size": 11
  },
  {
    "x": 84,
    "y": 150,
    "text": "Tool for creation of Moire's",
    "bold": false,
    "size": 11
  },
  {
    "x": 3,
    "y": 150,
    "text": "Description:",
    "bold": true,
    "size": 11
  },
  {
    "x": 84,
    "y": 122,
    "text": "Software for Computer Art - Term Project",
    "bold": false,
    "size": 11
  },
  {
    "x": 3,
    "y": 122,
    "text": "Project:",
    "bold": true,
    "size": 11
  },
  {
    "x": 3,
    "y": 98,
    "text": "Course:",
    "bold": true,
    "size": 11
  },
  {
    "x": 3,
    "y": 75,
    "text": "Author:",
    "bold": true,
    "size": 11
  },
  {
    "x": 84,
    "y": 98,
    "text": "VIN - Computer Art",
    "bold": false,
    "size": 11
  },
  {
    "x": 84,
    "y": 75,
    "text": "Bc. Michal Doležel",
    "bold": false,
    "size": 11
  },
  {
    "x": 82,
    "y": 9,
    "text": "MoireMaker",
    "bold": true,
    "size": 21
  }
];
export function aboutWindow(dialog) {
  const content = dialog.querySelector('#aboutContent');
  for (const label of labels) {
    const span = document.createElement('span');
    span.textContent = label.text;
    Object.assign(span.style, {left:label.x+'px', top:label.y+'px', fontWeight:label.bold?'bold':'normal', fontSize:label.size+'px'});
    content.append(span);
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
}
