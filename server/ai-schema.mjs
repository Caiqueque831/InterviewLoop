export const text = { type: 'string', maxLength: 3000 }
export const short = { type: 'string', maxLength: 400 }
export const array = (items, maxItems, minItems = 0) => ({ type: 'array', items, minItems, maxItems })
export const object = properties => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
})
export const choice = (...values) => ({ type: 'string', enum: values })
