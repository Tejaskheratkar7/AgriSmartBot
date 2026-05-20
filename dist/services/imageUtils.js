export const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            // This is the critical part: 
            // reader.result looks like "data:image/png;base64,iVBOR..."
            // We only want the part AFTER the comma.
            const result = reader.result;
            const base64String = result.split(',')[1];
            resolve(base64String);
        };
        reader.onerror = (error) => reject(error);
    });
};
