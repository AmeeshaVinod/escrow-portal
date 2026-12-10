require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');
const User = require('./src/models/User');
const Contract = require('./src/models/Contract');
const Deposit = require('./src/models/Deposit');
const Transaction = require('./src/models/Transaction');
const authService = require('./src/services/authService');
const contractService = require('./src/services/contractService');
const milestoneService = require('./src/services/milestoneService');

const PASSWORD = 'password123';

(async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Contract.deleteMany({}), Deposit.deleteMany({})]);
  await Transaction.collection.deleteMany({}); // bypasses the immutability hook on purpose

  const mk = async (name, email, role) => (await authService.register({ name, email, password: PASSWORD, role })).user;
  const c1 = await mk('Client One', 'client1@demo.com', 'CLIENT');
  const c2 = await mk('Client Two', 'client2@demo.com', 'CLIENT');
  const v1 = await mk('Vendor One', 'vendor1@demo.com', 'VENDOR');
  const v2 = await mk('Vendor Two', 'vendor2@demo.com', 'VENDOR');
  const v3 = await mk('Vendor Three', 'vendor3@demo.com', 'VENDOR');

  // Contract 1: client1, vendor1 + sub-vendor2 (20%): RELEASED / FUNDED / PENDING
  const k1 = await contractService.createContract(c1.id, {
    title: 'Website Build', vendorId: v1.id, subVendorId: v2.id, subVendorPercent: 20,
    milestones: [
      { title: 'Design', amount: 1000000 },
      { title: 'Development', amount: 1500000 },
      { title: 'Launch', amount: 500000 },
    ],
  });
  await milestoneService.fund(c1.id, k1.milestones[0]._id);
  await milestoneService.release(c1.id, k1.milestones[0]._id);
  await milestoneService.fund(c1.id, k1.milestones[1]._id);

  // Contract 2: client1, vendor3 only: REFUNDED / FUNDED
  const k2 = await contractService.createContract(c1.id, {
    title: 'Mobile App', vendorId: v3.id,
    milestones: [{ title: 'Prototype', amount: 800000 }, { title: 'Beta', amount: 600000 }],
  });
  await milestoneService.fund(c1.id, k2.milestones[0]._id);
  await milestoneService.refund(c1.id, k2.milestones[0]._id);
  await milestoneService.fund(c1.id, k2.milestones[1]._id);

  // Contract 3: client2, vendor2 + sub-vendor3 (10%): RELEASED / PENDING
  const k3 = await contractService.createContract(c2.id, {
    title: 'Brand Identity', vendorId: v2.id, subVendorId: v3.id, subVendorPercent: 10,
    milestones: [{ title: 'Logo', amount: 700000 }, { title: 'Guidelines', amount: 2000000 }],
  });
  await milestoneService.fund(c2.id, k3.milestones[0]._id);
  await milestoneService.release(c2.id, k3.milestones[0]._id);

  console.log('Seed complete. Login password for all users:', PASSWORD);
  console.log('client1@demo.com, client2@demo.com, vendor1@demo.com, vendor2@demo.com, vendor3@demo.com');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });