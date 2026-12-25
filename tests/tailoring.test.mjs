import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readMeasurements,measurementError,tailoringGroups} from '../src/lib/tailoring.ts';
test('Upper, Salwar and Palazzo have independent fields',()=>{
  assert.deepEqual(tailoringGroups.map(g=>g.title),['Upper','Salwar','Palazzo']);
  const keys=tailoringGroups.flatMap(g=>g.fields.map(([key])=>key));
  assert.equal(new Set(keys).size,keys.length);
  const input=Object.fromEntries(keys.map((k,i)=>[k,String(i+1)]));
  Object.assign(input,{plates:'Two',zipper:'Side',notes:'Loose fit',sizeRequired:'XL'});
  const saved=readMeasurements(input);
  assert.deepEqual(saved,input);
  assert.equal(measurementError(saved),undefined);
  assert.notEqual(saved.salwarLength,saved.palazzoLength);
  assert.match(measurementError({...saved,palazzoLength:'-5'}),/Palazzo length/);
  assert.equal(measurementError(readMeasurements({bust:'34',waist:'30',hip:'36'})),undefined);
});
