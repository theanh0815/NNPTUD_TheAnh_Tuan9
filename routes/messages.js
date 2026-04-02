var express = require('express');
var router = express.Router();
let messageModel = require('../schemas/messages');
let authHandler = require('../utils/authHandler');

// GET "/": Get the last message of each user that the current user texted or texted the current user
router.get('/', authHandler.checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;

        // Aggregate to find the latest message per user conversation
        let messages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserId },
                        { to: currentUserId }
                    ]
                }
            },
            {
                $sort: { createdAt: -1 }
            },
            {
                $group: {
                    _id: {
                        $cond: [
                            { $eq: ["$from", currentUserId] },
                            "$to",
                            "$from"
                        ]
                    },
                    lastMessage: { $first: "$$ROOT" }
                }
            },
            {
                $replaceRoot: { newRoot: "$lastMessage" }
            },
            {
                $sort: { createdAt: -1 }
            }
        ]);
        
        // Populate sender and receiver info
        await messageModel.populate(messages, { path: 'from to', select: 'username email fullName avatarUrl' });
        
        res.send(messages);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

// GET "/:userID": Get all messages between current user and the provided userID
router.get('/:userID', authHandler.checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let otherUserId = req.params.userID;
        
        let messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: otherUserId },
                { from: otherUserId, to: currentUserId }
            ]
        }).sort({ createdAt: 1 }).populate('from to', 'username email fullName avatarUrl');
        
        res.send(messages);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

// POST "/": Create a new message
router.post('/', authHandler.checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let { to, type, text } = req.body;
        
        let messageData = {
            from: currentUserId,
            to: to,
            messageContent: {
                type: type,
                text: text
            }
        };

        let newMessage = new messageModel(messageData);
        await newMessage.save();
        
        res.status(201).send(newMessage);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

module.exports = router;
