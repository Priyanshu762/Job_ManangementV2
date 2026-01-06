const mongoose = require("../config/db.config");
mongoose.Promise = global.Promise;
const db = {};
db.mongoose = mongoose;

const {jobEntity} = require("./job.model");
const {jobHistoryEntity} = require("./jobHistory.model");

db.JobEntity = jobEntity;
db.JobHistoryEntity = jobHistoryEntity;

module.exports = db;
