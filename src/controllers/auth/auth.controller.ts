import { Request, Response} from 'express';
import { registerSchema, loginSchema } from './auth.Schema';
import {User} from '../../models/user.model';
import { comparePassword, hashPassword } from '../../lib/hash';
import jwt from 'jsonwebtoken';
import { sendEmail } from '../../lib/email';
import { createAccessToken, createRefreshToken} from '../../lib/token';

function getAppUrl(){
    return process.env.APP_URL || `http://localhost:${process.env.PORT}`;
}

export async function registerHandler(req: Request, res: Response){
    try{
        const result = registerSchema.safeParse(req.body);

        if(!result.success){
            return res.status(400).json({
                message: "Invalid request data",
                errors: result.error.flatten()
            })
        }

        const {email, password, name} = result.data;

        const normalizedEmail = email.toLowerCase().trim();

        const existingUser = await User.findOne({email: normalizedEmail});

        if(existingUser){
            return res.status(409).json({
                message: "User with this email already exists"
            })
        }
        const passwordHash = await hashPassword(password);

        const newUser = await User.create({
            name,
            email: normalizedEmail,
            passwordHash,
            role:'user',
            isEmailVerified: false,
            twoFactorEnabled: false
        })

        //email verification part
        const verifyToken = jwt.sign(
            {
                sub: newUser.id
            },
            process.env.JWT_ACCESS_SECRET!,
            {
                expiresIn: '1d'
            }
        )

      const verifyUrl = `${getAppUrl()}/auth/verify-email?token=${verifyToken}`; 

      await sendEmail(
        newUser.email,
        'Verify your email address',
        `<p>Hi ${newUser.name},</p><p>Please click <a href="${verifyUrl}">here</a> to verify your email address.</p>`
      );

      return res.status(201).json({
        message: "User registered successfully. Please check your email to verify your account.",
        user:{
            id: newUser.id,
            email: newUser.email,
            name: newUser.name,
            role: newUser.role,
            isEmailVerified: newUser.isEmailVerified
        }
      })
    }catch(err){
        return res.status(500).json({
            message:"internal server error"
        })
    }
}

export async function verifyEmailHandler(req: Request, res: Response){
    const token = req.query.token as string ;
    if(!token){
        return res.status(400).json({
            message: "Verification token is missing"
        })
    }

    try{
        const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as {
            sub: string;
        }

        const user =await User.findById(payload.sub);
        if(!user){
            return res.status(404).json({
                message:"User not found"
            })
        }
        if(user.isEmailVerified){
            return res.status(400).json({
                message: "Email is already verified"
            })
        }
        user.isEmailVerified = true;

        await user.save();

        return res.status(200).json({
            message: "Email verified successfully"
        })
    }catch(err){
        console.log(err);
        return res.status(500).json({
            message: "Internal server error"
        })
        
    }
}

export async function loginHandler(req: Request, res: Response){
   try{
    const result = loginSchema.safeParse(req.body);

    if(!result.success){
            return res.status(400).json({
                message: "Invalid request data",
                errors: result.error.flatten()
            })
        }

        const {email, password} = result.data;
        const normalizedEmail= email.toLowerCase().trim();

        const user = await User.findOne({email: normalizedEmail});

        if(!user){
            return res.status(401).json({
                message: "Invalid email or password"
            })
        }

        const isPasswordValid = await comparePassword(password, user.passwordHash);

        if(!isPasswordValid){
            return res.status(401).json({
                message:"Invalid password"
            })
        }

        if(!user.isEmailVerified){
            return res.status(403).json({
                message: "Please verify your email to login"
            })
        }

        const accessToken = createAccessToken(
            user.id,
            user.role,
            user.tokenVersion
        )
        
        const refreshToken = createRefreshToken(
            user.id,
            user.tokenVersion
        )
        const isProd = process.env.NODE_ENV==='production';

        res.cookie("refreshToken", refreshToken,{
            httpOnly: true,
            secure: isProd,
            sameSite: 'lax',
            maxAge: 7*24*60*60*1000 //7 days
        })
        return res.status(200).json({
            message: "Login successful",
            accessToken,
            user:{
                id: user.id,
                email: user.email,
                role: user.role,
                isEmailVerified: user.isEmailVerified,
                twoFactorEnabled: user.twoFactorEnabled
            }
        })

   }catch(err){
     console.log(err);
        return res.status(500).json({
            message: "Internal server error"
        })
   }
}