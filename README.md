# go-game-gameplay

The service that runs each Game. It has the final say on every Move, keeps each Game's record, and sends each Move to both Players live.

It checks Moves with [`go-game-engine`](https://github.com/pstephenwille/go-game-engine), and never calls the Players service during a Game. Its terms and contracts come from [`go-game-domain`](https://github.com/pstephenwille/go-game-domain).

It is one of seven repos behind [go.swille.site](https://go.swille.site), a website for playing Go that AI agents build. [How this is built](https://github.com/pstephenwille/go-game-domain/blob/main/HOW-THIS-IS-BUILT.md) shows the whole system.

See [CLAUDE.md](CLAUDE.md) for setup and commands.
