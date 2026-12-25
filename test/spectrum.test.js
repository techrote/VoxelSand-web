import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeWaveSpectrum,WAVE_SIDE} from '../src/spectrum.js';

test('the inverse FFT yields a reproducible, zero-mean evolving surface and signed normals',()=>{
 const field=makeWaveSpectrum(),a=field.sample(0).slice(),b=field.sample(.4).slice();
 assert.equal(a.length,4*WAVE_SIDE**2);
 assert.deepEqual(a,makeWaveSpectrum().sample(0));
 assert.notDeepEqual(a,b);
 let mean=0,high=0,low=0,slopes=0;
 for(let i=0;i<a.length;i+=4){
  mean+=a[i]-128;high+=a[i]>155;low+=a[i]<101;
  slopes+=a[i+1]!==128&&a[i+2]!==128;
 }
 assert.ok(Math.abs(mean)<50);
 assert.ok(high>50&&low>50&&slopes>WAVE_SIDE**2/2);
});

