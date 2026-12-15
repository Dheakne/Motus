const Joi = require('joi');

exports.checkoutSchema = Joi.object({
  plan: Joi.string().valid('monthly', 'annual').required().messages({
    'any.only': 'Plano inválido',
    'any.required': 'Escolha um plano',
  }),
  return_url: Joi.string().max(2048).optional(),
});
