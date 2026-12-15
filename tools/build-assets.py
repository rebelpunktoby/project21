#!/usr/bin/env python3
"""Kept for old notes: the build step is now tools/build.py, which does all of this and more."""
import os, subprocess, sys
subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "build.py"), *sys.argv[1:]], check=True)
