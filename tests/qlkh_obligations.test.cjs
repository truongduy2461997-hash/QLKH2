'use strict';
// Regression test: synthetic data only; no real customer records or Firebase access.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'qlkh.html'), 'utf8');
const FUNCTIONS = [
  "trackedScheduledKey",
  "trackedScheduledAmount",
  "trackedScheduledDays",
  "trackedScheduledComponentDays",
  "captureScheduledDueLedger",
  "trackedFutureDueRows",
  "sourceOverdueShadowsScheduled",
  "linkedLoanPaidKeys",
  "overdueLedgerRows",
  "overdueTrackerKey",
  "overdueContractKey",
  "automatedReceipt",
  "excelOverridesLegacy",
  "principalMarked",
  "overduePaymentConflict",
  "loanContractId",
  "isCurrentTrackedLoan",
  "loanFromExcelSnapshot",
  "loanPrincipalDueAmount",
  "cloudDatasetMs",
  "isOlderCloudLoanDataset",
  "mergeCloudDatasetLatest",
  "loanScheduledDate",
  "loanStoredKeyMatches",
  "syncOverdueTrackerFromLoans",
  "todayBaseRows",
  "todayPaidKey",
  "setTodayPaid",
  "setPrincipalPaid",
  "principalBaseRows",
  "syncTodayPaidToLoans",
  "overdueEntryForLoan",
  "loanDueParts",
  "loanDueComponents",
  "groupLoanComponentsByDueDate",
  "makeDueRowFromComponents",
  "due7BaseRows",
  "updateOverdueDays",
  "updateOverdueTrackerPaidFromKeys",
  "setLoanKeysPaid"
];
function extractFunction(name) {
  const start = source.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('Missing function: ' + name);
  const end = source.indexOf('\nfunction ', start + 10);
  if (end < 0) throw new Error('Missing next top-level function after ' + name);
  return source.slice(start, end);
}

const mocks = "\nlet store={},paid={},principalV2={},todayPaid={},now='2026-11-23',state={loans:[]};\nconst perf={get loanContracts(){return new Set(state.loans.map(loanContractId).filter(Boolean))}};\nlet excelMeta={};\nfunction meta(){return excelMeta}\nfunction todayDate(){return new Date(now+'T00:00:00Z')}\nfunction excelDate(x){if(!x)return null;if(x instanceof Date)return x;const d=new Date(String(x).slice(0,10)+'T00:00:00Z');return Number.isFinite(d.getTime())?d:null}\nfunction dateOrdinal(x){const d=excelDate(x);return d?Math.floor(d.getTime()/86400000):null}\nfunction addDays(x,n){const d=excelDate(x);if(!d)return null;d.setUTCDate(d.getUTCDate()+Number(n));return d}\nfunction dkey(x){const d=excelDate(x);return d?d.toISOString().slice(0,10):''}\nfunction daysDiff(x){const d=dateOrdinal(x);return d===null?null:d-dateOrdinal(todayDate())}\nfunction norm(x){return String(x||'').toLowerCase()}\nfunction isConsumerLoan(r){return String(r.loanType||'').toLowerCase().includes('tieu dung')}\nfunction isBusinessLoan(r){return !isConsumerLoan(r)}\nfunction isMaturityPrincipalRow(){return false}\nfunction businessPayPrincipalInTab13(){return true}\nfunction hasPrincipalOverdue(r){return Number(r.vonQH||0)>0}\nfunction hasInterestOverdue(r){return Number(r.laiQH||0)+Number(r.laiPhat||0)>0}\nfunction loanOverdueInterestAmount(r){return Number(r.laiQH||0)+Number(r.laiPhat||0)}\nfunction loanEffectiveDueDate(r,k){return k==='principal'?r.vonDate:r.laiDate}\nfunction loanEffectiveDays(r,k){return (k==='principal'?hasPrincipalOverdue(r):hasInterestOverdue(r))?-3:daysDiff(k==='principal'?r.vonDate:r.laiDate)}\nfunction overdueTrackedDays(r,k){return trackedScheduledDays(overdueEntryForLoan(r,k))}\nfunction overdueTrackerStore(){return store}\nfunction saveOverdueTrackerStore(x){store=x;return store}\nfunction isOverdueTrackerPaidKey(k){return !!(store[k]&&store[k].status==='paid')}\nfunction loanObligationKey(r,kind,due){return ['loan',kind,r.contract||'',r.maKH||'',norm(r.name||''),dkey(due)].join('|')}\nfunction loanObligationLegacyAmountKey(r,k,due,amount){return loanObligationKey(r,k,due)+'|'+amount}\nfunction isLoanPaid(k){return String(k||'').split('||').every(x=>Object.keys(paid).some(stored=>loanStoredKeyMatches(stored,x)&&isActivePaidEntry(paid[stored])))}\nfunction paidStore(){return {loan:paid,today:todayPaid,principalV2}}\nfunction loanPaidEntryFromKey(k){return {key:k}}\nfunction paidActiveEntry(v){return {...v,status:'paid'}}\nfunction paidRestoredEntry(){return false}\nfunction savePaidStore(){}\nfunction renderAll(){}\nfunction invalidateActionCache(){}\nfunction alert(x){throw new Error(x)}\nfunction renderOverdueLedger(){}\nfunction jsq(x){return x}\nfunction addMonthsKeepDay(x,n){const d=excelDate(x);if(!d)return null;d.setUTCMonth(d.getUTCMonth()+n);return d}\nfunction isActivePaidEntry(v){return !!v&&v.status!=='restored'&&v.active!==false}\nfunction cleanPrincipalSpreadPaidStore(s){return s}\nfunction isShortTermLoanUnderOneYear(){return true}\nfunction todayPaidEntry(key,row,extra){return {key,source:'today',...extra}}\nfunction phoneFor(){return ''}\nconst PAID_KEY='test-paid';\nfunction storageSet(){}\n";
const scenario = "\nconst loan={maKH:'SYN001',name:'KH TEST',contract:'LD-TEST-001',cbtd:'RM SAMPLE',loanType:'Cho vay tieu dung',vonDate:'2026-11-25',laiDate:'2026-11-25',vonAmount:20000000,laiAmount:1234567,vonQH:0,laiQH:0,laiPhat:0};\nstate.loans=[loan];\ncaptureScheduledDueLedger(state.loans,true);\nlet rows=due7BaseRows(30,false);\nif(rows.length!==1||rows[0].need!==21234567)throw Error('Expected due loan in 30-day list');\nsetLoanKeysPaid(rows[0].key,true,'tab3');\nif(due7BaseRows(30,false).length!==0)throw Error('Paid still visible');\nsetLoanKeysPaid(rows[0].key,false,'tab3');\nif(due7BaseRows(30,false).length!==1)throw Error('Restore failed');\nnow='2026-11-28';\nstate.loans=[{...loan,vonDate:'2026-12-25',laiDate:'2026-12-25'}];\ncaptureScheduledDueLedger(state.loans,true);\nrows=due7BaseRows(30,false);\nconst retained=rows.find(x=>dkey(x.dueDate)==='2026-11-25');\nif(!retained||retained.need!==21234567)throw Error('Old due dropped on Excel rollover');\nupdateOverdueDays(retained.key,'10');\nconst overdue=store[retained.componentKeys[0]];\nif(trackedScheduledDays(overdue)!==10)throw Error('Manual overdue day not retained');\nnow='2026-11-30';\nif(trackedScheduledDays(overdue)!==12)throw Error('Day counter failed to progress');\nsetLoanKeysPaid(retained.key,true,'tab3');\nif(due7BaseRows(30,false).some(x=>dkey(x.dueDate)==='2026-11-25'))throw Error('Paid historic obligation returned');\nreturn {test:'PASS',initialAmount:21234567,daysAtSecondCheck:12};\n";
const script = '(function(){\n' + mocks + '\n' + FUNCTIONS.map(extractFunction).join('\n') + '\n' + scenario + '\n})()';
const result = vm.runInNewContext(script, {}, { timeout: 12000 });
assert.equal(result.test, 'PASS');
assert.equal(result.initialAmount, 21234567);
assert.equal(result.daysAtSecondCheck, 12);

const multiScenario = "\nconst a={maKH:'MULTI01',name:'TEST LOANS',contract:'LD-A',cbtd:'RM SAMPLE',loanType:'Cho vay tieu dung',vonDate:'2026-11-25',laiDate:'2026-11-25',vonAmount:5000000,laiAmount:500000,vonQH:0,laiQH:0,laiPhat:0};\nconst b={...a,contract:'LD-B',vonDate:'2026-11-29',laiDate:'2026-11-29',vonAmount:7000000,laiAmount:700000};\nstate.loans=[a,b];\ncaptureScheduledDueLedger(state.loans,true);\nlet rs=due7BaseRows(30,false);\nif(rs.length!==2)throw new Error('Two different due dates should form distinct rows: '+rs.length);\nconst first=rs.find(r=>r.contract.includes('LD-A'));\nif(!first)throw new Error('Missing contract A');\nsetLoanKeysPaid(first.key,true,'tab3');\nrs=due7BaseRows(30,false);\nif(rs.length!==1||!rs[0].contract.includes('LD-B'))throw new Error('Payment of A hid B');\nreturn {result:'PASS',remaining:rs[0].contract};\n";
const multiScript = '(function(){\n' + mocks + '\n' + FUNCTIONS.map(extractFunction).join('\n') + '\n' + multiScenario + '\n})()';
const multiResult = vm.runInNewContext(multiScript, {}, { timeout: 12000 });
assert.equal(multiResult.result, 'PASS');
assert.equal(multiResult.remaining, 'LD-B');
console.log('PASS: due -> paid -> restored -> Excel rollover -> manually edited overdue days -> paid; and multi-contract isolation');

const recurringPaymentScenario = `
const loan={maKH:'SYN-RECUR',name:'KH TEST MONTHLY',contract:'LD-RECUR',cbtd:'RM SAMPLE',loanType:'Kinh doanh',vonDate:'2026-12-05',laiDate:'2026-12-05',vonAmount:2000,laiAmount:200,vonQH:1000,laiQH:100,laiPhat:0};
now='2026-12-05';
state.loans=[loan];
const previous={...loan,vonDate:'2026-11-05',laiDate:'2026-11-05',vonQH:0,laiQH:0};
captureScheduledDueLedger([previous],true);
syncOverdueTrackerFromLoans();
captureScheduledDueLedger(state.loans,true);
const isScheduled = c=>c.principalPart==='scheduled'||c.interestPart==='scheduled';
const getFreshDue = ()=>due7BaseRows(7).flatMap(row=>row.components).filter(isScheduled);
const oldToday=todayBaseRows().find(row=>row.overdueTracker);
if(!oldToday)throw Error('Missing overdue row in Tab 1');
if(getFreshDue().length!==2||principalBaseRows().length!==2)throw Error('Excel must expose both periods on the same day');
if(mode==='today')setTodayPaid(oldToday.key,true);
if(mode==='principal'){
  const oldPrincipal=principalBaseRows().find(row=>row.paidKey===overdueTrackerKey(loan,'principal'));
  setPrincipalPaid(oldPrincipal.paidKey,true);
  if(principalBaseRows().length!==1)throw Error('Tab 2 kept the paid amount');
  const oldInterest=due7BaseRows(7).flatMap(row=>row.components).find(c=>c.interestPart==='overdue');
  setLoanKeysPaid(oldInterest.key,true,'tab3');
}
if(mode==='due'){
  const overdue=due7BaseRows(7).flatMap(row=>row.components).filter(c=>c.trackerKey&&c.key.startsWith('overdue|'));
  setLoanKeysPaid(overdue.map(c=>c.key).join('||'),true,'tab3');
}
const assertCurrentVisible = ()=>{
  if(getFreshDue().length!==2||getFreshDue().reduce((n,c)=>n+c.amount,0)!==2200)throw Error('Tab 3 lost current principal/interest');
  if(todayBaseRows().length!==1||todayBaseRows()[0].total!==2200)throw Error('Tab 1 did not retain only the current 2200');
  if(principalBaseRows().length!==(mode==='principal'?1:2)||!principalBaseRows().some(x=>x.principal===2000))throw Error('Tab 2 must only hide its own principal tick');
};
assertCurrentVisible();
syncTodayPaidToLoans();
syncOverdueTrackerFromLoans();
assertCurrentVisible();
state.loans=[{...loan,vonDate:'2027-01-05',laiDate:'2027-01-05',vonQH:2000,laiQH:200}];
now='2026-12-08';
syncOverdueTrackerFromLoans();
const renewed=overdueTrackerKey(state.loans[0],'principal');
if(isLoanPaid(renewed)||isOverdueTrackerPaidKey(renewed))throw Error('Old tick followed recurring overdue after Excel rollover');
if(!due7BaseRows(7).some(row=>row.componentKeys.includes(renewed)))throw Error('New overdue missing in Tab 3');
if(!todayBaseRows().some(row=>row.loanKeys.includes(renewed)))throw Error('New overdue missing in Tab 1');
if(!principalBaseRows().some(row=>row.paidKey===renewed))throw Error('New overdue missing in Tab 2');
return true;
`;
for (const mode of ['today','principal','due']) {
  const script = '(function(){\n' + mocks + '\nconst mode=' + JSON.stringify(mode) + ';\n'
    + FUNCTIONS.map(extractFunction).join('\n') + recurringPaymentScenario + '\n})()';
  assert.equal(vm.runInNewContext(script, {}, { timeout: 12000 }), true);
}

const legacyPaymentScenario = `
now='2026-12-06';
const loan={maKH:'LEGACY',name:'KH TEST LEGACY',contract:'LD-LEGACY',loanType:'Kinh doanh',vonDate:'2026-12-05',laiDate:'2026-12-05',vonAmount:1200,laiAmount:0,vonQH:1000,laiQH:0};
state.loans=[loan];
const oldKey=overdueContractKey(loan,'principal');
store[oldKey]={...loan,key:oldKey,kind:'principal',status:'paid',nextScheduledDate:'2026-12-05',amount:1000};
paid[oldKey]={at:'2026-12-05T12:00:00Z',vonDate:'2026-12-05',status:'paid'};
const currentKey=trackedScheduledKey(loan,'principal',loan.vonDate);
store[currentKey]={...loan,key:currentKey,kind:'principal',kindLabel:'Gốc',status:'paid',source:'scheduled_due',firstDueDate:loan.vonDate,amount:1200};
todayPaid['legacy-unknown']={source:'today',status:'paid'};
syncOverdueTrackerFromLoans();
captureScheduledDueLedger(state.loans);
syncTodayPaidToLoans();
if(!store[currentKey]||store[currentKey].status!=='open'||isLoanPaid(currentKey))throw Error('Inherited legacy flag still hides current installment');
if(!isOverdueTrackerPaidKey(overdueTrackerKey(loan,'principal')))throw Error('Same-period legacy tick not preserved');
if(!todayPaid['legacy-unknown']||!paid[oldKey])throw Error('Legacy history was discarded');
state.loans=[{...loan,vonDate:'2027-01-05',vonQH:1200}];
store[oldKey].nextScheduledDate='2027-01-05';
syncOverdueTrackerFromLoans();
if(isOverdueTrackerPaidKey(overdueTrackerKey(state.loans[0],'principal')))throw Error('Legacy receipt with overwritten tracker date hides a new period');
return true;
`;
assert.equal(vm.runInNewContext('(function(){\n' + mocks + FUNCTIONS.map(extractFunction).join('\n')
  + legacyPaymentScenario + '\n})()', {}, { timeout: 12000 }), true);
console.log('PASS: recurring payments across Tabs 1/2/3, repeated imports and legacy paid records');

const currentExcelScenario = `
now='2026-12-05';
const active={maKH:'SYN001',name:'KH TEST',contract:'LD-ACTIVE',cbtd:'RM TEST',loanType:'Kinh doanh',vonDate:'2026-12-08',laiDate:'2026-12-08',vonAmount:1500,laiAmount:80,outstanding:4500,vonQH:0,laiQH:0};
const settled={...active,contract:'LD-SETTLED',vonDate:'2026-11-08',laiDate:'2026-12-07',vonQH:1000};
state.loans=[active,settled];
syncOverdueTrackerFromLoans();
captureScheduledDueLedger(state.loans);
const past=trackedScheduledKey(settled,'principal',settled.vonDate);
const future=trackedScheduledKey(settled,'interest',settled.laiDate);
const overdue=overdueTrackerKey(settled,'principal');
const assertVisible = (containsSettled)=>{
  const rows=[todayBaseRows().flatMap(r=>r.contracts),principalBaseRows().map(r=>r.contract),due7BaseRows(7).map(r=>r.contract),overdueLedgerRows().map(r=>r.contract)];
  if(rows.some(list=>list.some(r=>r.includes('LD-SETTLED'))!==containsSettled))throw Error('Settled LD did not follow the current Excel snapshot');
};
assertVisible(true);
state.loans=[loanFromExcelSnapshot({...active,outstanding:3250})];
assertVisible(false);
if(trackedFutureDueRows(7).some(row=>row.contract==='LD-SETTLED'))throw Error('A saved scheduled amount leaked into the new report');
if(!store[past]||!store[future]||!store[overdue])throw Error('Removing an LD from the new report deleted its history');
const current=principalBaseRows()[0];
if(current.outstanding!==3250||current.principal!==1500)throw Error('Active LD did not use the new Excel balance');
const overridden=loanFromExcelSnapshot({...active,manualOutstanding:true,principalOverride:999999,outstanding:999999});
if(overridden.outstanding!==null||overridden.principalOverride!==undefined||loanPrincipalDueAmount(overridden)!==1500)throw Error('Saved override leaked into Excel amounts');
state.loans=[];
assertVisible(false);
excelMeta={uploadedAt:'2026-12-05T09:00:00Z'};
const older={id:'old',uploadedAt:'2026-12-05T08:00:00Z'};
const newer={id:'new',uploadedAt:'2026-12-05T10:00:00Z'};
if(!isOlderCloudLoanDataset(older)||isOlderCloudLoanDataset(newer)||mergeCloudDatasetLatest(older,newer)!==newer)throw Error('Cloud dataset freshness check failed');
return true;
`;
assert.equal(vm.runInNewContext('(function(){\n' + mocks + FUNCTIONS.map(extractFunction).join('\n')
  + currentExcelScenario + '\n})()', {}, { timeout: 12000 }), true);
console.log('PASS: current Excel controls LD membership and outstanding, including when the new report has no loans');

const conflictScenario = `
const loan={maKH:'SYN-03',contract:'LD-03',name:'KH TEST',vonDate:'2027-01-15'};
const key=overdueTrackerKey(loan,'principal');
state.reportMs=Date.parse('2026-12-21T07:39:12+07:00');
store[key]={...loan,key,kind:'principal',amount:3000,status:'paid',present:true};
paid[key]={status:'paid',at:'2026-12-21T06:00:00+07:00'};
if(!overduePaymentConflict(key))throw Error('Newer report must flag the older overdue receipt');
paid[key].at='2026-12-21T08:00:00+07:00';
if(overduePaymentConflict(key))throw Error('Same report must respect a later tick');
const old={reportMs:state.reportMs-1000,id:'old',uploadedAtMs:99999};
const fresh={reportMs:state.reportMs,id:'fresh',uploadedAtMs:1000};
if(mergeCloudDatasetLatest(old,fresh)!==fresh||!isOlderCloudLoanDataset(old))throw Error('Upload time defeated report time');
return true;
`;
assert.equal(vm.runInNewContext('(function(){\n'+mocks+FUNCTIONS.map(extractFunction).join('\n')
  +conflictScenario+'\n})()',{}, {timeout:12000}),true);
console.log('PASS: LN80 report time and overdue receipt reconciliation');
