const http = require('http');
const fs = require('fs');

http.get('http://localhost:5000/api/dashboard', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    fs.writeFileSync('d:\\english-japanese-vocabulary-learner\\scratch.json', data);
    console.log('Done');
  });
}).on('error', (err) => {
  console.error('Error:', err.message);
});
