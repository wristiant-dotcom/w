#!/usr/bin/env node

/**
 * Test CLI Parser with sample data
 */

const parser = require('./olt-cli-parser');

// Sample data from user
const onuInfoSample = `
OLT_HSGQ_4PORT(config)# show onu-info all
----------------------------------------------------------------------------------------------------
PON/ONU Mac-Address Status Auth Cfg Reg-time ONU-Name ONU-Desc
----------------------------------------------------------------------------------------------------
1/1 ec:82:63:1f:04:a2 Online TRUE TRUE 2025/11/19 13:39:28 WNC_EK_11_TK NO-DESCRIPTI
1/2 78:c1:a7:9b:82:e0 Online TRUE TRUE 2025/11/19 13:39:23 WNC_EK_11_NA NO-DESCRIPTI
1/3 c4:a3:66:68:1c:1d Online TRUE TRUE 2025/11/19 13:39:29 WNC_EK_11_PA NO-DESCRIPTI
----------------------------------------------------------------------------------------------------
Total: 100 Online:100 Offline:0
----------------------------------------------------------------------------------------------------
`;

const opticalSample = `
show optical-diag 1
----------------------------------------------------------------------------------------------------
PON/ONU ONU-Name Mac-address Temperature Voltage Bias Tx power Rx power
----------------------------------------------------------------------------------------------------
1/1 WNC_EK_11_TK ec:82:63:1f:04:a2 39 °C 3.24 V 17 mA 1.9399 dBm -4.6206 dBm
1/2 WNC_EK_11_NARMI_5 78:c1:a7:9b:82:e0 43 °C 3.22 V 16 mA 1.8698 dBm -16.5758 dBm
1/3 WNC_EK_11_PAK_HASAN c4:a3:66:68:1c:1d 50 °C 3.22 V 14 mA 2.4100 dBm -15.9007 dBm
`;

console.log('Testing ONU Info Parser...');
console.log('='.repeat(60));

const onuInfo = parser.parseOnuInfo(onuInfoSample);
console.log('ONU Info Result:');
console.log(JSON.stringify(onuInfo, null, 2));

console.log('\n' + '='.repeat(60));
console.log('Testing Optical Parser...');
console.log('='.repeat(60));

const opticalData = parser.parseOpticalRssi(opticalSample, '1');
console.log('Optical Data Result:');
console.log(JSON.stringify(opticalData, null, 2));

console.log('\n' + '='.repeat(60));
console.log('Testing Merge...');
console.log('='.repeat(60));

const merged = parser.mergeData(onuInfo, opticalData);
console.log('Merged Data:');
console.log(JSON.stringify(merged, null, 2));

console.log('\n' + '='.repeat(60));
console.log('Testing Tree Generation...');
console.log('='.repeat(60));

const tree = parser.generateTree('OLT_HSGQ_4PORT', merged);
console.log('Tree Structure:');
console.log(JSON.stringify(tree, null, 2));
