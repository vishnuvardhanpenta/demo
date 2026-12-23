import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAnswers,findAnswer,canAnswer} from '../answers.mjs';
import {matchesLocation,candidates} from '../matching.mjs';
test('Hyderabad excludes worldwide and other cities',()=>{
  const p={location:'Hyderabad',role:'Data Analyst',skills:'SQL, Python'};
  assert.ok(matchesLocation({location:'Hyderabad, Telangana, India'},p));
  assert.equal(matchesLocation({location:'Worldwide'},p),false);
  assert.equal(matchesLocation({location:'Bengaluru, India'},p),false);
});
test('answers require exact user-provided questions',()=>{
  const a=parseAnswers('How many years of Python experience do you have? = 3');
  assert.equal(findAnswer('How many years of Python experience do you have? *',a),'3');
  assert.equal(findAnswer('How many years of Java experience do you have?',a),'');
});
test('consent and demographic answers require manual review',()=>{
  assert.equal(canAnswer('I certify that the information is accurate'),false);
  assert.throws(()=>parseAnswers('Gender = Male'));
  assert.throws(()=>parseAnswers('I agree to the terms = Yes'));
});
