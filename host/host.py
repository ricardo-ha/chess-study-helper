#!/usr/bin/python3 -I
"""Native host: receives a FEN from the browser and returns only the evaluation.

The moves Stockfish calculates (pv, bestmove) are deliberately discarded here.
"""
import json
import re
import shutil
import struct
import subprocess
import sys
import threading

LIMITS = "depth 22 movetime 2500"
MIN_DEPTH = 8  # below this the bar jumps around erratically
FEN = re.compile(r"([pnbrqkPNBRQK1-8]+(?:/[pnbrqkPNBRQK1-8]+){7}) ([wb]) (-|[KQkqA-Ha-h]{1,4}) (-|[a-h][36])(?: \d{1,3} \d{1,4})?")
SCORE = re.compile(r"\bdepth (\d+) .*\bscore (cp|mate) (-?\d+)(?! (?:lower|upper)bound)\b")

out_lock = threading.Lock()


def send(msg):
    data = json.dumps(msg).encode()
    with out_lock:
        sys.stdout.buffer.write(struct.pack("=I", len(data)) + data)
        sys.stdout.buffer.flush()


def valid(fen):
    # fullmatch also prevents newlines (= UCI commands) from being smuggled into the engine.
    m = FEN.fullmatch(fen) if isinstance(fen, str) else None
    if not m:
        return False
    rows = m[1].split("/")
    return (m[1].count("K") == m[1].count("k") == 1
            and all(sum(int(c) if c.isdigit() else 1 for c in r) == 8 for r in rows))


def to_white(kind, value, turn):
    """Stockfish scores for the side to move; the bar, for White."""
    if kind == "mate" and value == 0:  # the side to move is already checkmated
        return {"winner": "b" if turn == "w" else "w"}
    return {kind: value if turn == "w" else -value}


class Engine:
    def __init__(self, path):
        self.proc = subprocess.Popen([path], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL, text=True, bufsize=1)
        self.lock = threading.Lock()
        self.job = self.pending = self.last = None
        self.write("uci", "setoption name Threads value 2", "setoption name Hash value 64")
        threading.Thread(target=self.read, daemon=True).start()

    def write(self, *lines):
        self.proc.stdin.write("".join(l + "\n" for l in lines))
        self.proc.stdin.flush()

    def alive(self):
        return self.proc.poll() is None

    def ask(self, job):
        with self.lock:
            if self.job:
                self.pending = job
                self.write("stop")
            else:
                self.start(job)

    def start(self, job):
        self.job, self.pending, self.last = job, None, None
        self.write("position fen " + job["fen"], "go " + LIMITS)

    def emit(self):
        if self.job and self.last and not self.pending:
            send({"type": "score", "id": self.job["id"], **self.last})

    def read(self):
        for line in self.proc.stdout:
            with self.lock:
                if not self.job:
                    continue
                if line.startswith("bestmove"):
                    self.emit()
                    self.job = None
                    if self.pending:
                        self.start(self.pending)
                elif m := SCORE.search(line):
                    self.last = to_white(m[2], int(m[3]), self.job["fen"].split()[1])
                    if int(m[1]) >= MIN_DEPTH:
                        self.emit()
        with self.lock:
            job = self.pending or self.job
            if job:
                send({"type": "error", "id": job["id"], "text": "Stockfish exited on this position"})


def main():
    path = shutil.which("stockfish", path="/usr/bin:/usr/local/bin:/usr/games")
    engine = None
    stdin = sys.stdin.buffer
    while len(head := stdin.read(4)) == 4:
        msg = json.loads(stdin.read(struct.unpack("=I", head)[0]))
        job = {"id": msg.get("id"), "fen": msg.get("fen")}
        if not path:
            send({"type": "error", "id": job["id"], "text": "Stockfish not found"})
        elif not valid(job["fen"]):
            send({"type": "error", "id": job["id"], "text": "Invalid position"})
        else:
            try:
                if not engine or not engine.alive():
                    engine = Engine(path)
                engine.ask(job)
            except OSError as e:
                engine = None
                send({"type": "error", "id": job["id"], "text": f"Stockfish failure: {e}"})
    if engine and engine.alive():
        engine.proc.kill()


if __name__ == "__main__":
    main()
