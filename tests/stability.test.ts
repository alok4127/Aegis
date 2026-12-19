import test from 'node:test'
import assert from 'node:assert/strict'
import {consistency} from '../src/stability.ts'
test('Visual samples require agreement across transformations and frames',()=>{
 assert.equal(consistency([2,3,2]),'consistent')
 assert.equal(consistency([-2,-6,-4]),'consistent')
 assert.equal(consistency([0,0.7,-1.5]),'consistent')
 assert.equal(consistency([10,0,-2]),'mixed')
 assert.equal(consistency([6,1.9,9]),'mixed')
 assert.equal(consistency([9,NaN,0]),'unknown')
 assert.equal(consistency([9]),'unknown')
})
