/**
 * Manual Jest mock for serialport
 * Prevents native binding load failures in test environment
 */

const EventEmitter = require('events');

const MockSerialPort = jest.fn().mockImplementation(() => {
    const instance = new EventEmitter();
    instance.write = jest.fn((data, callback) => {
        if (callback) setTimeout(callback, 0);
    });
    instance.close = jest.fn((callback) => {
        instance.isOpen = false;
        if (callback) setTimeout(callback, 0);
    });
    instance.open = jest.fn((callback) => {
        instance.isOpen = true;
        if (callback) setTimeout(callback, 0);
    });
    instance.isOpen = false;
    instance.pipe = jest.fn();
    instance.drain = jest.fn((callback) => {
        if (callback) setTimeout(callback, 0);
    });
    instance.flush = jest.fn((callback) => {
        if (callback) setTimeout(callback, 0);
    });
    return instance;
});

MockSerialPort.list = jest.fn().mockResolvedValue([]);

module.exports = {
    SerialPort: MockSerialPort
};
