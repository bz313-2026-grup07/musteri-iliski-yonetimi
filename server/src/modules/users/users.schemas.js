const { z } = require('zod');
const { ROLES } = require('../../constants');

const role = z.enum(Object.values(ROLES));
const fullName = z.string().trim().min(2).max(120);
// Santral dahili numarası; çağrı aktarımında temsilci bu numarayla eşleştirilir.
const extension = z.string().trim().regex(/^\d{2,6}$/, 'Dahili numara 2-6 haneli olmalı').nullable();
const password = z.string().min(8, 'Parola en az 8 karakter olmalı');

const createUserSchema = z.object({
  fullName,
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta adresi girilmeli'),
  password,
  role,
  extension: extension.optional(),
});

const updateUserSchema = z.object({
  fullName: fullName.optional(),
  role: role.optional(),
  isActive: z.boolean().optional(),
  password: password.optional(),
  extension: extension.optional(),
});

module.exports = { createUserSchema, updateUserSchema };
