/** @format */

module.exports = function mdStringLoader(source) {
  return `export default ${JSON.stringify(source)};`
}
