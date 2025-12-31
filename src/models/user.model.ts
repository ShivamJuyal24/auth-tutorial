import {Schema, model} from 'mongoose'

const userSchema = new Schema({
    email:{
        type:String,
        required:true,
        unique:true,
        trim:true,
        lowercase:true,
    },
    passwordHash:{
        type:String,
        required: true,
    },
    role:{
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    isEmailVerified:{
        type:Boolean,
        default:false,
    },
    name:{
        type:String,
        required:true,
        trim:true,
    },
    twoFactorEnabled:{
        type:Boolean,
        default:false,
    },
    twoFactorSecret:{
        type:String,
        default: undefined,
    },
    tokenVersion:{
        type:Number,
        default:0,
    },
    resetPasswordToken:{
        type: String,
        default: undefined,
    },
    resetPasswordExpires:{
        type: Date,
        default: undefined,
    }
},
{
    timestamps: true,
})

export const User = model('User', userSchema);