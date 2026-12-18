export class Order {
  constructor(ord = [0, 0, 0, 0]) { this.Ord = ord; }
  toString() { return this.Ord.map(n => ["SZ", "SV", "JZ", "JV"][n] ?? "").join("-"); }
  static all() {
    const result = [];
    for (let j=0;j<4;j++) for(let k=0;k<4;k++) if(k!==j)
      for(let l=0;l<4;l++) if(l!==k && l!==j)
        for(let m=0;m<4;m++) if(m!==l && m!==k && m!==j) result.push(new Order([j,k,l,m]));
    return result;
  }
}
