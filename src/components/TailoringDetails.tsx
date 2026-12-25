import {tailoringGroups,usesInches,type TailoringValues} from '../lib/tailoring';

export function TailoringDetails({values}:{values:TailoringValues}){
  return <div className="space-y-4">
    {tailoringGroups.map(group=>{
      const entries=group.fields.filter(([key])=>values[key]);
      if(!entries.length)return null;
      return <div key={group.title}>
        <h4 className="mb-2 text-xs font-medium uppercase tracking-widest text-[#815632]">{group.title}</h4>
        <dl className="db-measures grid grid-cols-2 sm:grid-cols-3 gap-2">
          {entries.map(([key,label])=><div key={key} className="bg-[#faf6ef] rounded-lg p-3 min-w-0 [overflow-wrap:anywhere]">
            <dt className="text-xs text-[#695445]">{label}</dt>
            <dd className="font-medium text-base">{values[key]}{usesInches(key)&&<span> in</span>}</dd>
          </div>)}
        </dl>
      </div>;
    })}
  </div>;
}
