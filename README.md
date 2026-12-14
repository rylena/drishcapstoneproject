# SenseDrive

[Open the smart alcohol detector simulator](https://rylena.github.io/drishcapstoneproject/)

A solo Class 12 AI capstone demonstration of pre-trip alcohol vapour warnings. The road safety theme connects to [SDG 3.6](https://sdgs.un.org/goals/goal3), with secondary links to SDGs 9, 11 and 16.

## Try it

Choose Baseline, Elevated and High exposure in sequence. Wait two seconds after each change for the five-sample window to settle. Inspect the gas prediction, alcohol votes and virtual ignition. Export CSV before changing sources or disconnecting. The log holds up to 14,400 samples in memory. [Sample spreadsheet data](sample.csv) contains simulated readings.

For local use, run `python3 -m http.server 8000` in this folder and visit http://localhost:8000.

## USB input

The [example Arduino sketch](firmware/firmware.ino) for a classic ESP32 reads GPIO34 four times a second. Use an appropriately conditioned analog input within board limits. In desktop Chrome or Edge, close any serial monitor, choose Connect ESP32 and select the board. The parser expects a decimal integer from 0 through 4095 on each line at 115200 baud. Data stays in the browser. USB support needs verification with the actual board.

## Model and interpretation

[Tatheer's MIT-licensed E-Nose model](https://github.com/tatheer583/E-Nose-system-/tree/667c47c633d0192827006c094c81fb8b8e58a208) was pretrained on synthetic five-sensor examples. See [licence](MODEL-LICENSE.txt). Run `python3 export.py` to reproduce forest.json from the pinned weights. The converter checks the file digest and reads numeric buffers without loading executable pickle objects. Internal nodes store feature index, threshold and left and right child indices. Pure leaves store a class number.

The browser evaluates the trees on [35, mean ADC × 1023 / 4095, 35, 15, 80] in MQ-2, MQ-3, MQ-5, MQ-7, MQ-135 order. The other inputs are fixed stand-ins. The chosen mapping and thresholds are illustrative. At least 20 alcohol votes produce a warning and at least 50 produce a high alert. Either blocks the virtual start. The plurality gas class can still be clean air during a warning.

This is a software demonstration with no validation against breath samples. It cannot estimate BAC, diagnose impairment or approve driving. No vehicle control, OLED or remote notification is implemented. The website, converter and sample firmware were developed with AI assistance.
