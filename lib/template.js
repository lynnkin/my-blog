// Leaves unmatched {{PLACEHOLDER}} tokens intact instead of blanking them,
// so missing template data shows up visibly in the generated output.
function renderTemplate(str, data) {
  return str.replace(/\{\{(\w+)\}\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(data, key) ? data[key] : match
  );
}

module.exports = { renderTemplate };
