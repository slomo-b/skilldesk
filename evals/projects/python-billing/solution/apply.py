import os
import shutil

here = os.path.dirname(os.path.abspath(__file__))
repo_dir = os.environ.get("REPO_DIR") or os.path.abspath("repo")
os.makedirs(repo_dir, exist_ok=True)
shutil.copyfile(os.path.join(here, "fixed", "billing.py"), os.path.join(repo_dir, "billing.py"))
