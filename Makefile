build-DewGuardApiFunction:
	python3 -m pip install -r backend/requirements-lambda.txt -t "$(ARTIFACTS_DIR)" --platform manylinux2014_x86_64 --only-binary=:all: --python-version 3.13
	cp -r backend "$(ARTIFACTS_DIR)/"
