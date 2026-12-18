const dateFormat = new Intl.DateTimeFormat(undefined,{dateStyle:'short'});
const timeFormat = new Intl.DateTimeFormat(undefined,{timeStyle:'short'});
const sizeFormat = new Intl.NumberFormat();
const units = ['KB','MB','GB'];

function formatSize(bytes) {
  if (bytes == null) return '';
  let amount = Math.max(1,Math.floor(bytes/1024)), unit = 0;
  while (unit < units.length - 1 && amount >= 1024) {
    amount = Math.floor(amount/1024);
    unit++;
  }
  return sizeFormat.format(amount) + ' ' + units[unit];
}

const byName = (a,b) => a.name.localeCompare(b.name,undefined,{sensitivity:'base'});

export function compareFileDetails(a,b,keys) {
  const directoryOrder = Number(b.directory) - Number(a.directory);
  for (const { column, direction } of keys) {
    const difference = directoryOrder ||
      (column === 'name' ? byName(a,b) : (a[column] ?? -Infinity) - (b[column] ?? -Infinity));
    if (difference) return difference*direction;
  }
  return directoryOrder || byName(a,b);
}

export function renderFileDetails(option,entry) {
  const date = entry.modified == null ? null : new Date(entry.modified);
  option.setAttribute('aria-label',entry.text);
  const [name,size,modified] = ['name','size','modified'].map(column=>{
    const cell = document.createElement('span');
    cell.className = 'file-' + column;
    return cell;
  });
  name.textContent = entry.name;
  size.textContent = formatSize(entry.size);
  if (date && Number.isFinite(date.getTime())) {
    const time = document.createElement('time');
    time.dateTime = date.toISOString();
    time.textContent = dateFormat.format(date) + ' ' + timeFormat.format(date);
    modified.append(time);
  }
  option.append(name,size,modified);
}
