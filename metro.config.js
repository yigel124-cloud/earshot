const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
config.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

// The proxy Worker is a separate project with its own node_modules; keep Metro out of it.
const proxyDir = path
  .join(__dirname, 'proxy')
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  .replace(/[\\/]+/g, '[\\\\/]')
config.resolver.blockList = [new RegExp(`^${proxyDir}[\\\\/].*`)]

module.exports = config
