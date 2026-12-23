/**
 * @layer model
 * @module User
 * @spec 1.3 Registration (Employee, no manager, hashed password) · 2.3 role, reporting manager, leave balance
 */
const mongoose = require('mongoose');
const { ROLES } = require('../constants/enums_1');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.EMPLOYEE, index: true },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    leaveBalance: { type: Number, default: 0, min: 0 },
    /** Incremented on logout so previously issued tokens stop working */
    tokenVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  const manager = this.manager && this.manager._id
    ? { id: this.manager._id.toString(), name: this.manager.name, email: this.manager.email }
    : this.manager
      ? { id: this.manager.toString() }
      : null;
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    manager,
    leaveBalance: this.leaveBalance,
    createdAt: this.createdAt,
  };
};

/** Limited view for pickers used by non-admin roles */
userSchema.methods.toSummary = function toSummary() {
  return { id: this._id.toString(), name: this.name, email: this.email, role: this.role };
};

module.exports = mongoose.model('User', userSchema);
