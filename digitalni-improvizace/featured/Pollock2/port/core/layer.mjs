import {Reader,Writer} from '../qt/datastream.mjs';
export class Layer {
  constructor(id=0n,name='',zLevel=-1){this.m_id=BigInt(id);this.m_name=name;this.m_zLevel=zLevel;this.m_curves=[];}
  id(){return this.m_id;}name(){return this.m_name;}zLevel(){return this.m_zLevel;}curves(){return this.m_curves.slice();}
  read(data){const s=new Reader(data);this.m_id=s.u64();this.m_name=s.string();this.m_zLevel=s.i32();}
  write(){return new Writer().u64(this.m_id).string(this.m_name).i32(this.m_zLevel).result();}
}
