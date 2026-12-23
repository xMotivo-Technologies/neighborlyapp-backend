const UserModel = require("../../models/User");
const bcrypt = require("bcrypt");

const handleRegister = async (req, res) => {
  const { email, password, firstName, lastName } = req.body;

  if (!email || !password || !firstName || !lastName) {
    return res.status(400).json({ message: "email, password, firstName and lastName are required" });
  }

  // "" (a blank form field) must be treated the same as omitting the field
  // entirely — phoneNumber's unique index is sparse, which only excludes
  // documents where the field is truly missing, not ones storing "". Two
  // users both submitting "" would otherwise collide on it just like two
  // nulls used to before the index became sparse.
  const phoneNumber = req.body.phoneNumber || undefined;

  const normalizedEmail = email.toLowerCase().trim();

  try {
    // 1. Check if user already exists (active or deleted)
    const orClauses = [{ email: normalizedEmail }];
    if (phoneNumber) orClauses.push({ phoneNumber });

    const existingUser = await UserModel.findOne({ $or: orClauses });

    // 2. If user exists
    if (existingUser) {

      if (!existingUser.isDeleted) {
        if (existingUser.email === normalizedEmail) {
          return res.status(400).json({ message: "Email already exists" });
        }

        // Only a real, matching phone number counts as a collision — two
        // accounts that both simply omit a phone number are not a duplicate.
        if (phoneNumber && existingUser.phoneNumber === phoneNumber) {
          return res.status(400).json({ message: "Phone number already exists" });
        }
      }

      // CASE B: User was deleted → RESTORE account
      if (existingUser.isDeleted) {
        const hashedPassword = await bcrypt.hash(password, 10);

        existingUser.isDeleted = false;
        existingUser.deletedAt = null;
        existingUser.firstName = firstName;
        existingUser.lastName = lastName;
        // Only overwrite if a new one was actually provided — otherwise
        // leave whatever phone number was already on the account alone.
        if (phoneNumber) existingUser.phoneNumber = phoneNumber;
        existingUser.hashPass = hashedPassword;

        await existingUser.save();

        return res.status(200).json({
          message: "Account restored successfully",
        });
      }
    }

    // 3. If no user exists → create new one
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await UserModel.create({
      email: normalizedEmail,
      phoneNumber,
      hashPass: hashedPassword,
      firstName,
      lastName,
      isDeleted: false,
    });

    return res.status(201).json({
      message: "Account created successfully",
      user: {
        id: newUser._id,
        email: newUser.email,
        firstName: newUser.firstName,
      },
    });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

module.exports = {
  handleRegister,
};