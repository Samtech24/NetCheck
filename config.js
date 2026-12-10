// NetCheck settings. Each value can be changed with an environment variable.
module.exports = {
  port: Number(process.env.PORT || 3000),
  dbFile: process.env.NETCHECK_DB || 'netcheck.db',
  scanIntervalSec: Number(process.env.SCAN_INTERVAL || 60),
  slowMs: Number(process.env.SLOW_MS || 100),
  // Path to a simulated network file. Leave empty to scan the real network.
  simFile: process.env.NETCHECK_SIM || '',
  autoScan: process.env.AUTO_SCAN !== '0'
};
