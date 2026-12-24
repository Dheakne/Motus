const Joi = require('joi');

exports.loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Digite um email válido',
    'string.empty': 'Informe o email',
    'any.required': 'Informe o email',
  }),
  password: Joi.string().min(6).required().messages({
    'string.min': 'A senha deve ter pelo menos 6 caracteres',
    'string.empty': 'Informe a senha',
    'any.required': 'Informe a senha',
  }),
});

exports.completeProfileSchema = Joi.object({
  name: Joi.string().trim().min(1).required().messages({
    'any.required': 'Informe seu nome',
    'string.empty': 'Informe seu nome',
  }),
  lastName: Joi.string().trim().allow('').optional(),
  phone: Joi.string().allow('', null).optional(),
  birthDate: Joi.string()
    .pattern(/^\d{2}\/\d{2}\/\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'Data de nascimento inválida. Use o formato DD/MM/YYYY',
      'string.empty': 'Informe a data de nascimento',
      'any.required': 'Informe a data de nascimento',
    }),
  consent_terms: Joi.boolean().valid(true).required().messages({
    'any.only': 'É preciso aceitar os Termos de Uso e a Política de Privacidade',
    'any.required': 'É preciso aceitar os Termos de Uso e a Política de Privacidade',
  }),
  consent_health_data: Joi.boolean().valid(true).required().messages({
    'any.only': 'É preciso consentir com o tratamento dos dados de saúde',
    'any.required': 'É preciso consentir com o tratamento dos dados de saúde',
  }),
});

exports.registerSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Digite um email válido',
    'string.empty': 'Informe o email',
    'any.required': 'Informe o email',
  }),
  password: Joi.string().min(6).required().messages({
    'string.min': 'A senha deve ter pelo menos 6 caracteres',
    'string.empty': 'Informe a senha',
    'any.required': 'Informe a senha',
  }),
  name: Joi.string().min(1).required().messages({
    'any.required': 'Informe seu nome',
    'string.empty': 'Informe seu nome',
  }),
  lastName: Joi.string().min(1).required().messages({
    'any.required': 'Informe seu sobrenome',
    'string.empty': 'Informe seu sobrenome',
  }),
  phone: Joi.string().allow('', null).optional(),
  // RNE-015: data de nascimento obrigatória no cadastro
  birthDate: Joi.string()
    .pattern(/^\d{2}\/\d{2}\/\d{4}$/)
    .required()
    .messages({
      'string.pattern.base': 'Data de nascimento inválida. Use o formato DD/MM/YYYY',
      'string.empty': 'Informe a data de nascimento',
      'any.required': 'Informe a data de nascimento',
    }),
  // RNE-006: o cadastro só é concluído com o aceite dos Termos e da Política de
  // Privacidade e o consentimento destacado para dados de saúde (art. 11 da LGPD).
  // O app já exige os dois; aqui a regra vale também para quem chamar a API direto.
  consent_terms: Joi.boolean().valid(true).required().messages({
    'any.only': 'É preciso aceitar os Termos de Uso e a Política de Privacidade',
    'any.required': 'É preciso aceitar os Termos de Uso e a Política de Privacidade',
  }),
  consent_health_data: Joi.boolean().valid(true).required().messages({
    'any.only': 'É preciso consentir com o tratamento dos dados de saúde',
    'any.required': 'É preciso consentir com o tratamento dos dados de saúde',
  }),
});
