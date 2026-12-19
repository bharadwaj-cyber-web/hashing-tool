// Run: node test.js  — checks the MD5/HMAC code against Node's built-in crypto.
const nodeCrypto = require('crypto');
const { md5, hex, digest, ALGOS } = require('./hashing.js');
let fails = 0;
const check = (name, a, b) => { if (a !== b) { fails++; console.log('FAIL', name, a, b); } };

check('md5 hello', hex(md5(new TextEncoder().encode('hello'))), '5d41402abc4b2a76b9719d911017c592');
(async () => {
  for (let n = 0; n < 300; n++) {
    const data = nodeCrypto.randomBytes(n);
    check('md5 len ' + n, hex(md5(data)), nodeCrypto.createHash('md5').update(data).digest('hex'));
  }
  const key = Buffer.from('secret'), msg = Buffer.from('The quick brown fox');
  for (const a of ALGOS) {
    const node = a.replace('-', '').toLowerCase();
    check(a + ' plain', await digest(a, msg), nodeCrypto.createHash(node).update(msg).digest('hex'));
    check(a + ' hmac', await digest(a, msg, key), nodeCrypto.createHmac(node, key).update(msg).digest('hex'));
  }
  console.log(fails ? fails + ' test(s) failed' : 'All tests passed');
  process.exit(fails ? 1 : 0);
})();
