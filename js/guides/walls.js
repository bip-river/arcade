// Walls' strategy guide: principles only. The balls never stand still, so there is no
// position a lesson could settle for certain.

export const guide = {
  game: 'walls',
  title: 'Playing Walls well',
  tips: [
    { head: 'Start a wall behind the balls.', text: 'Swipe just after a ball has passed and is heading away. It has to cross the window and come back before it can reach your wall.' },
    { head: 'Short walls are safe walls.', text: 'A wall grows at a steady pace, so a short one sets quickly. Work in from the sides, where both ends have little way to go.' },
    { head: 'Start near the side a ball is closer to.', text: 'The ends grow at the same speed. Start close to the threatened side and that end sets first. The far end has longer to go, but the ball is busy elsewhere.' },
    { head: 'Half a wall is still worth having.', text: 'When a ball breaks one end, the other end still sets. It costs a life, but the stub shortens every wall you build to it afterward.' },
    { head: 'Split the balls up.', text: 'A wall with balls on both sides fences nothing off, but each ball now has its own room. After that, one wall in a room fences off everything the ball isn’t in.' },
    { head: 'Squeeze each ball into a small room.', text: 'A ball in a narrow room bounces back fast, so build the squeezing wall away from it, then leave that room alone.' },
    { head: 'Don’t stop at 75% by accident.', text: 'Squares past 75% count five times. When you’re close, look for one large last wall instead of a small one that only just gets there.' },
    { head: 'Lives are worth points.', text: 'Each life left when a board clears adds 20, and a quick board adds more. On early boards, careful beats fast.' },
  ],
  fine: 'Hint stops the balls and tries walls out from every other square. It shows the one that fences off the most with neither end broken. It’s right for that instant only, so swipe along it without waiting. A game that uses Hint doesn’t count for best score.',
};
