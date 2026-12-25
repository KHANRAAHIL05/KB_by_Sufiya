export const tailoringGroups = [
  {title:'Upper', fields:[
    ['length','Shirt length'], ['bust','Chest'], ['waist','Waist'], ['hip','Hip'],
    ['ghera','Ghera'], ['slits','Slits (Chaak)'], ['shoulder','Teera (shoulder)'],
    ['neckFront','Neck (front)'], ['neckBack','Neck (back)'], ['sleeve','Sleeves'],
    ['sleeveOpening','Sleeves (Moohri)'], ['plates','Plates'], ['zipper','Zipper'],
    ['dupattaLength','Dupatta length'], ['blouse','Blouse']
  ]},
  {title:'Salwar', fields:[
    ['salwarLength','Salwar length'], ['belt','Belt'], ['pahunchaLength','Pahuncha length'],
    ['pahunchaWidth','Pahuncha width'], ['thighs','Thighs'], ['lehnga','Lehnga']
  ]},
  {title:'Palazzo', fields:[
    ['palazzoLength','Palazzo length'], ['palazzoBelt','Belt'], ['palazzoPahunchaLength','Pahuncha length'],
    ['palazzoPahunchaWidth','Pahuncha width'], ['palazzoThighs','Thighs']
  ]}
] as const;

export type TailoringKey = typeof tailoringGroups[number]['fields'][number][0];
export type TailoringValues = Partial<Record<TailoringKey,string>>;
export const usesInches=(key:TailoringKey)=>key!=='plates' && key!=='zipper';
export const requiredMeasure=(key:TailoringKey)=>['bust','waist','hip'].includes(key);

export function readMeasurements(raw:Record<string,unknown>){
  const values:TailoringValues={};
  for(const group of tailoringGroups){
    for(const [key] of group.fields){
      const value=raw[key];
      if(value==null||value==='')continue;
      if(typeof value!=='string'||value.length>80)return;
      values[key]=value.trim();
    }
  }
  return {...values,bust:values.bust??'',waist:values.waist??'',hip:values.hip??'',length:values.length??'',
    notes:typeof raw.notes==='string'?raw.notes.trim().slice(0,240):'',
    sizeRequired:typeof raw.sizeRequired==='string'?raw.sizeRequired.trim().slice(0,32):''};
}

export function measurementError(values:TailoringValues){
  for(const group of tailoringGroups){
    for(const [key,label] of group.fields){
      const value=values[key];
      if(requiredMeasure(key)&&!value?.trim())return 'Enter your '+label.toLowerCase()+' measurement.';
      if(value&&usesInches(key)&&(!/^\d{1,3}(?:\.\d{1,2})?$/.test(value)||Number(value)<=0||Number(value)>200))
        return label+' must be greater than 0 and up to 200 inches, with at most two decimal places.';
    }
  }
}
