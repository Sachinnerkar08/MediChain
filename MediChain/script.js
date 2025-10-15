// --- BLOCKCHAIN CORE --- //

class Block {
    constructor(index, timestamp, data, previousHash = '') {
        this.index = index;
        this.timestamp = timestamp;
        this.data = data; // Medical record data + file hash
        this.previousHash = previousHash;
        this.hash = this.calculateHash();
    }

    calculateHash() {
        return CryptoJS.SHA256(
            this.index + this.previousHash + this.timestamp + JSON.stringify(this.data)
        ).toString();
    }
}

class Blockchain {
    constructor() {
        this.chain = [this.createGenesisBlock()];
    }

    createGenesisBlock() {
        return new Block(0, new Date().toISOString(), "Genesis Block", "0");
    }

    getLatestBlock() {
        return this.chain[this.chain.length - 1];
    }

    addBlock(newBlock) {
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.hash = newBlock.calculateHash();
        this.chain.push(newBlock);
    }

    isChainValid() {
        for (let i = 1; i < this.chain.length; i++) {
            const currentBlock = this.chain[i];
            const previousBlock = this.chain[i - 1];
            if (currentBlock.hash !== currentBlock.calculateHash()) return false;
            if (currentBlock.previousHash !== previousBlock.hash) return false;
        }
        return true;
    }
}

// --- UTILITY FUNCTION --- //

/**
 * Reads a file and calculates its SHA256 hash.
 * @param {File} file - The file to hash.
 * @returns {Promise<string>} A promise that resolves with the file's hash.
 */
function hashFile(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            resolve(null); // Resolve with null if no file is provided
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            const binary = event.target.result;
            const wordArray = CryptoJS.lib.WordArray.create(binary);
            const hash = CryptoJS.SHA256(wordArray).toString();
            resolve(hash);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
    });
}

// --- UI LOGIC --- //

document.addEventListener('DOMContentLoaded', () => {
    const medicalChain = new Blockchain();

    // Event listener for adding a new medical record
    document.getElementById('addRecordBtn').addEventListener('click', async () => {
        const patientId = document.getElementById('patientId').value;
        const recordType = document.getElementById('recordType').value;
        const details = document.getElementById('details').value;
        const isShared = document.getElementById('shareRecord').checked;
        const reportFile = document.getElementById('reportFile').files[0];

        if (!patientId || !recordType || !details) {
            alert('Please fill in Patient ID, Record Type, and Details.');
            return;
        }

        try {
            const fileHash = await hashFile(reportFile);

            const medicalData = {
                patientId,
                recordType,
                details,
                isShared,
                reportHash: fileHash // Store hash of the report, will be null if no file
            };

            const newBlock = new Block(medicalChain.getLatestBlock().index + 1, new Date().toISOString(), medicalData);
            medicalChain.addBlock(newBlock);

            displayBlockchain();
            // Clear form
            document.getElementById('patientId').value = '';
            document.getElementById('recordType').value = '';
            document.getElementById('details').value = '';
            document.getElementById('shareRecord').checked = false;
            document.getElementById('reportFile').value = '';

        } catch (error) {
            console.error("Error hashing file:", error);
            alert("Could not process the file. Please try again.");
        }
    });

    // Event listener for the doctor to view records
    document.getElementById('viewRecordsBtn').addEventListener('click', () => {
        const patientIdQuery = document.getElementById('patientIdQuery').value;
        const doctorView = document.getElementById('doctorView');
        doctorView.innerHTML = '';

        if (!patientIdQuery) {
            alert('Please enter a Patient ID.');
            return;
        }

        const sharedRecords = medicalChain.chain.filter(block =>
            block.data.patientId === patientIdQuery && block.data.isShared === true
        );

        if (sharedRecords.length > 0) {
            sharedRecords.forEach(block => {
                const recordElement = document.createElement('div');
                recordElement.className = 'block-data';
                recordElement.innerHTML = `<pre>${JSON.stringify(block.data, null, 2)}</pre>`;
                doctorView.appendChild(recordElement);
            });
        } else {
            doctorView.innerHTML = `<p>No shared records found for Patient ID: ${patientIdQuery}</p>`;
        }
    });

    // Event listener for verifying a specific report file
    document.getElementById('verifyReportBtn').addEventListener('click', async () => {
        const blockNumber = parseInt(document.getElementById('blockNumber').value);
        const reportToVerify = document.getElementById('reportToVerify').files[0];
        const reportStatusEl = document.getElementById('reportStatus');

        if (isNaN(blockNumber) || !reportToVerify) {
            alert("Please specify a block number and upload the report to verify.");
            return;
        }
        if (blockNumber <= 0 || blockNumber >= medicalChain.chain.length) {
            alert("Invalid block number. Please enter a valid index from the chain.");
            return;
        }

        try {
            const uploadedFileHash = await hashFile(reportToVerify);
            const blockToVerify = medicalChain.chain[blockNumber];
            const storedHash = blockToVerify.data.reportHash;
            
            if (!storedHash) {
                reportStatusEl.textContent = 'Status: This record has no associated report file. ⚠️';
                reportStatusEl.style.color = 'orange';
                return;
            }

            if (uploadedFileHash === storedHash) {
                reportStatusEl.textContent = 'Status: Report is AUTHENTIC. ✅ The hashes match.';
                reportStatusEl.style.color = 'green';
            } else {
                reportStatusEl.textContent = 'Status: TAMPERED! ❌ The report file does not match the blockchain record.';
                reportStatusEl.style.color = 'red';
            }
        } catch (error) {
            console.error("Error during report verification:", error);
            alert("Could not verify the report.");
        }
    });

    // Event listener to verify the entire chain's integrity
    document.getElementById('verifyChainBtn').addEventListener('click', () => {
        const chainStatusEl = document.getElementById('chainStatus');
        const isValid = medicalChain.isChainValid();
        chainStatusEl.textContent = `Status: The chain is ${isValid ? 'VALID ✅' : 'INVALID ❌'}.`;
        chainStatusEl.style.color = isValid ? 'green' : 'red';
    });
    
    // Function to render the blockchain on the page
    function displayBlockchain() {
        const blockchainContainer = document.getElementById('blockchain');
        blockchainContainer.innerHTML = '';
        medicalChain.chain.forEach(block => {
            const blockElement = document.createElement('div');
            blockElement.className = 'block';
            const dataString = JSON.stringify(block.data, null, 2);

            blockElement.innerHTML = `
                <p><strong>Block #${block.index}</strong></p>
                <div class="block-data"><pre>${dataString}</pre></div>
                <p><small>Timestamp: ${block.timestamp}</small></p>
                <p>
                    <small>Previous Hash:</small><br>
                    <span class="block-hash">${block.previousHash}</span>
                </p>
                <p>
                    <small>Hash:</small><br>
                    <span class="block-hash">${block.hash}</span>
                </p>
            `;
            blockchainContainer.appendChild(blockElement);
        });
    }

    // Initial display
    displayBlockchain();
});