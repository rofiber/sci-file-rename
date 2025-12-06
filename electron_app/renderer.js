let state = {
  folderPath: null,
  extension: null,
  csvPath: null,
  files: [],
  newNames: [],
  validated: false,
  hasDuplicates: false
};

const selectFolderBtn = document.getElementById('selectFolderBtn');
const folderPathDisplay = document.getElementById('folderPath');
const extensionSelect = document.getElementById('extensionSelect');
const fileList = document.getElementById('fileList');
const fileCount = document.getElementById('fileCount');
const selectCSVBtn = document.getElementById('selectCSVBtn');
const csvPathDisplay = document.getElementById('csvPath');
const newExtensionInput = document.getElementById('newExtension');
const validateBtn = document.getElementById('validateBtn');
const validationStatus = document.getElementById('validationStatus');
const previewSection = document.getElementById('previewSection');
const previewBody = document.getElementById('previewBody');
const renameBtn = document.getElementById('renameBtn');
const renameStatus = document.getElementById('renameStatus');
const duplicateModal = document.getElementById('duplicateModal');
const duplicateMessage = document.getElementById('duplicateMessage');
const cancelDuplicateBtn = document.getElementById('cancelDuplicateBtn');
const confirmDuplicateBtn = document.getElementById('confirmDuplicateBtn');
const successModal = document.getElementById('successModal');
const successMessage = document.getElementById('successMessage');
const closeSuccessBtn = document.getElementById('closeSuccessBtn');

function formatDate(timestamp) {
  const date = new Date(timestamp * 1000);
  return date.toLocaleString();
}

function showElement(element) {
  element.classList.remove('hidden');
}

function hideElement(element) {
  element.classList.add('hidden');
}

function setStatus(element, message, type) {
  element.textContent = message;
  element.className = `status-message status-${type}`;
  showElement(element);
}

function resetState() {
  state = {
    folderPath: null,
    extension: null,
    csvPath: null,
    files: [],
    newNames: [],
    validated: false,
    hasDuplicates: false
  };
}

selectFolderBtn.addEventListener('click', async () => {
  const result = await window.electronAPI.selectFolder();
  
  if (result.success && result.path) {
    state.folderPath = result.path;
    folderPathDisplay.textContent = result.path;
    showElement(folderPathDisplay);
    
    const extResult = await window.electronAPI.getExtensions(result.path);
    
    if (extResult.success && extResult.extensions.length > 0) {
      extensionSelect.innerHTML = '<option value="">-- Select file type --</option>';
      extResult.extensions.forEach(ext => {
        const option = document.createElement('option');
        option.value = ext;
        option.textContent = ext;
        extensionSelect.appendChild(option);
      });
      extensionSelect.disabled = false;
    } else {
      extensionSelect.innerHTML = '<option value="">-- No files found --</option>';
      extensionSelect.disabled = true;
    }
    
    hideElement(fileList);
    hideElement(fileCount);
    state.extension = null;
    state.files = [];
    selectCSVBtn.disabled = true;
    newExtensionInput.disabled = true;
    validateBtn.disabled = true;
    renameBtn.disabled = true;
    hideElement(validationStatus);
    hideElement(previewSection);
    hideElement(renameStatus);
  }
});

extensionSelect.addEventListener('change', async () => {
  const extension = extensionSelect.value;
  
  if (!extension) {
    hideElement(fileList);
    hideElement(fileCount);
    selectCSVBtn.disabled = true;
    return;
  }
  
  state.extension = extension;
  
  const result = await window.electronAPI.getFiles(state.folderPath, extension);
  
  if (result.success) {
    state.files = result.files;
    
    fileList.innerHTML = '';
    result.files.forEach((file, index) => {
      const div = document.createElement('div');
      div.className = 'file-item';
      div.innerHTML = `
        <span class="file-name">${index + 1}. ${file.name}</span>
        <span class="file-date">${formatDate(file.mtime)}</span>
      `;
      fileList.appendChild(div);
    });
    
    showElement(fileList);
    setStatus(fileCount, `Found ${result.files.length} file(s) of type ${extension}, sorted by modification time`, 'info');
    
    selectCSVBtn.disabled = false;
    newExtensionInput.disabled = false;
    newExtensionInput.value = extension.replace('.', '');
  } else {
    setStatus(fileCount, `Error: ${result.error}`, 'error');
  }
});

selectCSVBtn.addEventListener('click', async () => {
  const result = await window.electronAPI.selectCSV();
  
  if (result.success && result.path) {
    state.csvPath = result.path;
    csvPathDisplay.textContent = result.path;
    showElement(csvPathDisplay);
    
    const parseResult = await window.electronAPI.parseCSV(result.path);
    
    if (parseResult.success) {
      state.newNames = parseResult.names;
      validateBtn.disabled = false;
      hideElement(validationStatus);
      hideElement(previewSection);
      renameBtn.disabled = true;
    } else {
      setStatus(validationStatus, `Error parsing CSV: ${parseResult.error}`, 'error');
      validateBtn.disabled = true;
    }
  }
});

validateBtn.addEventListener('click', async () => {
  if (!state.folderPath || !state.extension || !state.csvPath) {
    setStatus(validationStatus, 'Please complete all previous steps first', 'error');
    return;
  }
  
  const newExt = newExtensionInput.value.trim();
  if (!newExt) {
    setStatus(validationStatus, 'Please enter the new file extension', 'error');
    return;
  }
  
  const result = await window.electronAPI.validate(state.folderPath, state.extension, state.csvPath);
  
  if (!result.success) {
    setStatus(validationStatus, `Validation error: ${result.error}`, 'error');
    renameBtn.disabled = true;
    hideElement(previewSection);
    return;
  }
  
  const validation = result.validation;
  
  if (!validation.count_match) {
    setStatus(validationStatus, 
      `Error: File count (${validation.file_count}) does not match CSV name count (${validation.name_count})`, 
      'error');
    renameBtn.disabled = true;
    hideElement(previewSection);
    return;
  }
  
  if (Object.keys(validation.duplicates).length > 0) {
    const dupCount = validation.duplicate_count;
    const dupNames = Object.entries(validation.duplicates)
      .map(([name, count]) => `"${name}" (${count} times)`)
      .join(', ');
    
    duplicateMessage.innerHTML = `
      Found <strong>${dupCount}</strong> duplicate file name(s):<br><br>
      ${dupNames}<br><br>
      Do you want to continue with the rename operation?
    `;
    
    state.hasDuplicates = true;
    duplicateModal.classList.add('active');
    return;
  }
  
  completeValidation();
});

function completeValidation() {
  state.validated = true;
  setStatus(validationStatus, 'Validation successful! Ready to rename.', 'success');
  
  const newExt = newExtensionInput.value.trim().startsWith('.') 
    ? newExtensionInput.value.trim() 
    : '.' + newExtensionInput.value.trim();
  
  previewBody.innerHTML = '';
  state.files.forEach((file, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>${file.name}</td>
      <td>${state.newNames[index]}${newExt}</td>
    `;
    previewBody.appendChild(tr);
  });
  
  showElement(previewSection);
  renameBtn.disabled = false;
}

cancelDuplicateBtn.addEventListener('click', () => {
  duplicateModal.classList.remove('active');
  setStatus(validationStatus, 'Rename cancelled due to duplicate names', 'warning');
  renameBtn.disabled = true;
});

confirmDuplicateBtn.addEventListener('click', () => {
  duplicateModal.classList.remove('active');
  completeValidation();
});

renameBtn.addEventListener('click', async () => {
  if (!state.validated) {
    setStatus(renameStatus, 'Please validate first', 'error');
    return;
  }
  
  const newExt = newExtensionInput.value.trim();
  
  renameBtn.disabled = true;
  setStatus(renameStatus, 'Renaming files...', 'info');
  
  const result = await window.electronAPI.renameFiles(
    state.folderPath,
    state.extension,
    state.csvPath,
    newExt
  );
  
  if (result.success && result.result.success) {
    const renamedCount = result.result.renamed.length;
    successMessage.textContent = `Successfully renamed ${renamedCount} file(s)!`;
    successModal.classList.add('active');
    setStatus(renameStatus, `Successfully renamed ${renamedCount} file(s)!`, 'success');
    
    state.validated = false;
    hideElement(previewSection);
    
    const extResult = await window.electronAPI.getFiles(state.folderPath, state.extension);
    if (extResult.success) {
      state.files = extResult.files;
      fileList.innerHTML = '';
      extResult.files.forEach((file, index) => {
        const div = document.createElement('div');
        div.className = 'file-item';
        div.innerHTML = `
          <span class="file-name">${index + 1}. ${file.name}</span>
          <span class="file-date">${formatDate(file.mtime)}</span>
        `;
        fileList.appendChild(div);
      });
    }
  } else {
    const errorMsg = result.result?.errors?.map(e => `${e.file}: ${e.error}`).join('; ') || result.error || 'Unknown error';
    setStatus(renameStatus, `Error during rename: ${errorMsg}`, 'error');
    renameBtn.disabled = false;
  }
});

closeSuccessBtn.addEventListener('click', () => {
  successModal.classList.remove('active');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    duplicateModal.classList.remove('active');
    successModal.classList.remove('active');
  }
});
