const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/vocab-learner', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(async () => {
  const StudyLogSchema = new mongoose.Schema({
    date: { type: String, required: true, unique: true },
    totalReviews: { type: Number, default: 0 },
    correctReviews: { type: Number, default: 0 }
  }, { timestamps: true });
  
  const ReviewHistorySchema = new mongoose.Schema({
    wordId: { type: mongoose.Schema.Types.ObjectId, required: true },
    deckId: { type: mongoose.Schema.Types.ObjectId, required: true },
    rating: { type: String, required: true },
    timestamp: { type: String, required: true },
    timeTakenMs: { type: Number, default: 0 }
  });

  const StudyLog = mongoose.models.StudyLog || mongoose.model('StudyLog', StudyLogSchema);
  const ReviewHistory = mongoose.models.ReviewHistory || mongoose.model('ReviewHistory', ReviewHistorySchema);

  const today = new Date().toISOString().split('T')[0];
  
  await StudyLog.findOneAndUpdate(
    { date: today },
    { totalReviews: 50, correctReviews: 45 },
    { upsert: true, new: true }
  );

  const dummyWordId = new mongoose.Types.ObjectId();
  const dummyDeckId = new mongoose.Types.ObjectId();
  
  await ReviewHistory.deleteMany({ timestamp: { $regex: `^${today}` } });
  
  for (let i = 0; i < 50; i++) {
    await new ReviewHistory({
      wordId: dummyWordId,
      deckId: dummyDeckId,
      rating: 'good',
      timestamp: new Date().toISOString(),
      timeTakenMs: Math.floor(Math.random() * 5000) + 2000
    }).save();
  }

  console.log('Dummy data injected for ' + today);
  mongoose.connection.close();
}).catch(console.error);
