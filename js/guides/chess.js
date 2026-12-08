// Chess's strategy guide: principles only, for someone who knows how the pieces move and
// wants to stop losing them. Lessons could come later (find the fork, mate in one).

export const guide = {
  game: 'chess',
  title: 'Playing Chess well',
  tips: [
    { head: 'Before every move, ask what the last move attacks.', text: 'Most games between new players are decided by a piece left where it can be taken for nothing. Look at what your opponent’s move threatens before you think about your own plan.' },
    { head: 'Know what the pieces are worth.', text: 'Pawn 1, knight 3, bishop 3, rook 5, queen 9. Trade when you get more than you give. The number beside your name shows how far ahead you are.' },
    { head: 'Start in the center.', text: 'Move a center pawn two squares on move one. Pieces in the middle reach both sides of the board, and pawns there give them room.' },
    { head: 'Bring out knights and bishops early.', text: 'Get each one off the back row before you move any piece twice. Leave the queen at home at first, because she gets chased when she comes out early.' },
    { head: 'Castle in the first ten moves.', text: 'It puts your king behind a wall of pawns and brings a rook toward the middle. Don’t push the pawns in front of a castled king without a reason.' },
    { head: 'Look for a move that attacks two things.', text: 'A knight that attacks a king and a rook at once wins the rook. Any piece can do it. Checks and captures are the first moves to look at.' },
    { head: 'When you’re ahead, trade pieces.', text: 'Being a rook up matters more with fewer pieces on the board. When you’re behind, keep pieces on and look for chances.' },
    { head: 'In the endgame, use your king.', text: 'Once the queens are gone the king is safe to walk to the middle, and it is strong there. Push a pawn that has no enemy pawn in front of it or beside its path.' },
    { head: 'Put rooks on open files.', text: 'A rook does little behind its own pawn. On a file with no pawns it reaches all the way into the other side’s position.' },
  ],
  fine: 'Hint asks the computer at its strongest for a move, giving it under a second, and says what the move does when that can be said simply. Easy looks one move ahead and sometimes plays carelessly. Medium looks three moves ahead. Hard looks as far as it can in about a second and a half.',
};
