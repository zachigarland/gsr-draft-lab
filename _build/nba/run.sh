#!/bin/sh
# usage: run.sh script.py [args]   (isolated mode, so nothing in the data folder can be imported by accident)
D=$(cd "$(dirname "$0")" && pwd); S=$1; shift
exec python3 -I -c "import sys,runpy; sys.path.insert(0,'$D'); sys.argv=['$S']+sys.argv[1:]; runpy.run_path('$D/$S',run_name='__main__')" "$@"
