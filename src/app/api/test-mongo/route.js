import { NextResponse } from 'next/server';
import { MongoClient } from 'mongodb';

export async function GET() {
  try {
    // Test MongoDB connection
    const mongoClient = new MongoClient(process.env.MONGODB_URI);
    
    await mongoClient.connect();
    console.log('✅ Connected to MongoDB successfully');
    
    const db = mongoClient.db('mediaware');
    const collection = db.collection('query_logs');
    
    // Get count of existing documents
    const count = await collection.countDocuments();
    
    await mongoClient.close();
    
    return NextResponse.json({
      success: true,
      message: 'MongoDB connection successful',
      database: 'mediaware',
      collection: 'query_logs',
      existingRecords: count,
      connectionString: process.env.MONGODB_URI?.replace(/\/\/.*@/, '//***@') // Hide credentials
    });
    
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    
    return NextResponse.json({
      success: false,
      error: error.message,
      suggestion: 'Make sure MongoDB is running locally or check your Atlas connection string'
    }, { status: 500 });
  }
}