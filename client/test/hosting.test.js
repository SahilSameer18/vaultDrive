import { test } from 'node:test';
import assert from 'node:assert/strict';
import { securityHeaders } from '../scripts/security-headers.js';
test('hosting CSP derives all protected content directives from the configured API origin',()=>{
 const csp=securityHeaders('https://custom-api.example.test/api/v1')['Content-Security-Policy'];
 for(const directive of ['connect-src','img-src','media-src','frame-src'])assert.match(csp.split(';').find(part=>part.trim().startsWith(directive)),/https:\/\/custom-api.example.test/);
 assert.doesNotMatch(csp,/vaultdrive-pjca/);assert.match(csp,/frame-ancestors 'none'/);
 assert.doesNotMatch(csp,/fonts\.googleapis\.com|fonts\.gstatic\.com/);
 assert.match(csp,/font-src 'self'/);
 for(const directive of ['script-src','style-src','frame-src','connect-src'])assert.match(csp.split(';').find(part=>part.trim().startsWith(directive)),/https:\/\/accounts\.google\.com/);
 assert.throws(()=>securityHeaders('javascript:alert(1)'));
 assert.throws(()=>securityHeaders('https://user:secret@example.test/api/v1'));
});
