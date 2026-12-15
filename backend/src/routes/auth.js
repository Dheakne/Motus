const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  loginSchema,
  registerSchema,
  completeProfileSchema,
} = require('../validators/authSchemas');
const { login, register, completeProfile } = require('../controllers/authController');

router.post('/login', validate(loginSchema), login);
router.post('/register', validate(registerSchema), register);
router.post('/complete-profile', authMiddleware, validate(completeProfileSchema), completeProfile);

module.exports = router;
