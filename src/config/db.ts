import mongoose from "mongoose";

export async function connectToDB(){
    try{
        await mongoose.connect(process.env.MONGO_URI!)
        console.log("Connected to the database successfully.");
    }catch(err){
       console.error("Failed to connect to the database:", err);
       process.exit(1);
    }
}