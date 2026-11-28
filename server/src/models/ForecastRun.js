import mongoose from 'mongoose';

// ForecastRun: a record of one forecast run (spec 6.2). A run is a record,
// not a live view: re-running with new inputs creates a new ForecastRun.
// Old runs are kept so a user can compare "before disputing FLAG-02"
// with "after". No output may be stored without its inputs and confidence.
const forecastRunSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, unique: true, index: true },
    dealId: { type: String, required: true, index: true },
    orgId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    concerns: {
      type: [String], default: [],
      validate: [(v) => v.length <= 3, 'At most 3 areas of concern'],
    },
    outputs: { type: mongoose.Schema.Types.Mixed, required: true },
    inputsSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

forecastRunSchema.index({ dealId: 1, createdAt: -1 });
forecastRunSchema.index({ orgId: 1, createdAt: -1 });

export const ForecastRun = mongoose.model('ForecastRun', forecastRunSchema);
export default ForecastRun;
