const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = name => ({ type: Schema.Types.ObjectId, ref: name });

const User = mongoose.model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, lowercase: true, required: true },
  hash: { type: String, required: true },
  role: { type: String, enum: ['super_admin', 'hr', 'recruiter', 'employee', 'cand'], default: 'hr' },
  company: { type: String, default: 'HireFlow Corp' },
  department: { type: String, default: 'Human Resources' },
  position: { type: String, default: '' },
  phone: { type: String, default: '' },
  active: { type: Boolean, default: true },
  permissions: {
    recruitment: { type: Boolean, default: true },
    screening: { type: Boolean, default: true },
    candidates: { type: Boolean, default: true },
    interviews: { type: Boolean, default: true },
    employees: { type: Boolean, default: true },
    attendance: { type: Boolean, default: true },
    leaves: { type: Boolean, default: true },
    documents: { type: Boolean, default: true },
    reports: { type: Boolean, default: true },
    settings: { type: Boolean, default: false }
  }
}, { timestamps: true }));

const Department = mongoose.model('Department', new Schema({
  org: { type: String, default: 'HireFlow Corp' },
  name: { type: String, required: true },
  head: { type: String, default: '' },
  description: { type: String, default: '' }
}, { timestamps: true }));

const Job = mongoose.model('Job', new Schema({
  hr: ref('User'),
  company: { type: String, default: 'HireFlow Corp' },
  title: { type: String, required: true },
  department: { type: String, default: 'Engineering' },
  description: { type: String, default: '' },
  skills: [String],
  minYears: { type: Number, default: 0 },
  deadline: Date,
  status: { type: String, enum: ['Active', 'Closed', 'Draft'], default: 'Active' },
  slots: [Date]
}, { timestamps: true }));

const Application = mongoose.model('Application', new Schema({
  company: { type: String, default: 'HireFlow Corp' },
  job: ref('Job'),
  candidate: ref('User'),
  name: String,
  email: String,
  phone: { type: String, default: '' },
  education: { type: String, default: '' },
  experienceSummary: { type: String, default: '' },
  file: String,
  cvHash: { type: String, default: '' },
  isDuplicate: { type: Boolean, default: false },
  duplicateOf: { type: String, default: '' },
  skills: [String],
  matched: [String],
  yrs: { type: Number, default: 0 },
  score: { type: Number, default: 0 },
  summary: String,
  aiRecommended: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['Under Review', 'Shortlisted', 'Rejected', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Sent', 'Hired', 'Offered'],
    default: 'Under Review'
  },
  notes: [{ author: String, text: String, at: { type: Date, default: Date.now } }],
  slot: Date,
  meet: String,
  interviewFeedback: { type: String, default: '' },
  interviewResult: { type: String, enum: ['Pending', 'Passed', 'Failed', 'On Hold'], default: 'Pending' },
  interviewHistory: [{
    slot: Date,
    meet: String,
    status: String,
    feedback: String,
    result: String,
    updatedAt: { type: Date, default: Date.now }
  }],
  offer: {
    salary: String,
    designation: String,
    joiningDate: String,
    department: String,
    at: Date
  },
  accepted: Boolean,
  reminded: Boolean,
  hiredEmployeeId: ref('Employee')
}, { timestamps: true }));

const Employee = mongoose.model('Employee', new Schema({
  user: ref('User'),
  application: ref('Application'),
  company: { type: String, default: 'HireFlow Corp' },
  employeeCode: { type: String, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, default: '' },
  department: { type: String, default: 'General' },
  position: { type: String, required: true },
  joiningDate: { type: Date, default: Date.now },
  salary: { type: String, default: '' },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  leaveBalance: {
    annual: { type: Number, default: 14 },
    sick: { type: Number, default: 8 },
    casual: { type: Number, default: 6 }
  },
  documents: [{
    title: String,
    type: String,
    issuedAt: { type: Date, default: Date.now },
    meta: Schema.Types.Mixed
  }],
  history: [{
    action: String,
    details: String,
    by: String,
    at: { type: Date, default: Date.now }
  }]
}, { timestamps: true }));

const Attendance = mongoose.model('Attendance', new Schema({
  company: { type: String, default: 'HireFlow Corp' },
  employee: ref('Employee'),
  user: ref('User'),
  date: { type: String, required: true },
  checkIn: Date,
  checkOut: Date,
  status: { type: String, enum: ['Present', 'Absent', 'Late', 'Half Day'], default: 'Present' },
  correctedBy: String,
  correctionNote: String
}, { timestamps: true }));

const Leave = mongoose.model('Leave', new Schema({
  company: { type: String, default: 'HireFlow Corp' },
  employee: ref('Employee'),
  user: ref('User'),
  leaveType: { type: String, enum: ['Annual', 'Sick', 'Casual', 'Unpaid'], default: 'Annual' },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  days: { type: Number, default: 1 },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  reviewedBy: String,
  reviewNote: String
}, { timestamps: true }));

const GeneratedDoc = mongoose.model('GeneratedDoc', new Schema({
  company: { type: String, default: 'HireFlow Corp' },
  templateType: {
    type: String,
    enum: ['Offer Letter', 'Appointment Letter', 'Rejection Letter', 'Experience Certificate', 'Employment Verification', 'Employee Document'],
    required: true
  },
  recipientName: { type: String, required: true },
  recipientEmail: { type: String, default: '' },
  employee: ref('Employee'),
  application: ref('Application'),
  payload: Schema.Types.Mixed,
  createdBy: ref('User')
}, { timestamps: true }));

const Notification = mongoose.model('Notification', new Schema({
  company: { type: String, default: 'HireFlow Corp' },
  user: ref('User'),
  roleTarget: String,
  title: String,
  message: String,
  category: { type: String, default: 'System' },
  read: { type: Boolean, default: false },
  link: { type: String, default: '' }
}, { timestamps: true }));

const Mail = mongoose.model('Mail', new Schema({
  hr: ref('User'),
  to: String,
  subject: String,
  body: String,
  sent: Boolean
}, { timestamps: true }));

const ActivityLog = mongoose.model('ActivityLog', new Schema({
  company: { type: String, default: 'HireFlow Corp' },
  actor: ref('User'),
  actorName: String,
  actorRole: String,
  action: String,
  module: String,
  details: String
}, { timestamps: true }));

const Setting = mongoose.model('Setting', new Schema({
  key: { type: String, unique: true },
  companyName: { type: String, default: 'HireFlow Corp' },
  blindScreening: { type: Boolean, default: true },
  autoShortlistThreshold: { type: Number, default: 80 },
  autoRejectThreshold: { type: Number, default: 50 },
  workStartHour: { type: String, default: '09:30' }
}, { timestamps: true }));

module.exports = {
  User, Department, Job, Application, Employee,
  Attendance, Leave, GeneratedDoc, Notification, Mail, ActivityLog, Setting
};

