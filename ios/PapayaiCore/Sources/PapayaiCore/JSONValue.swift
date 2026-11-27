// Sdilena netypova JSON hodnota pro row mapping a PostgREST transport.
// JS zaznamy nesou libovolne klice, proto zde zadny staticky typ.
import Foundation

public enum JSONValue: Sendable, Equatable {
    case string(String)
    case number(Double)
    case bool(Bool)
    case null
    case array([JSONValue])
    case object([String: JSONValue])
}

extension JSONValue {
    public var asString: String? {
        if case .string(let s) = self { return s }
        return nil
    }
    public var asNumber: Double? {
        if case .number(let n) = self { return n }
        return nil
    }
    public var asBool: Bool? {
        if case .bool(let b) = self { return b }
        return nil
    }
    public var asObject: [String: JSONValue]? {
        if case .object(let o) = self { return o }
        return nil
    }
    public var asArray: [JSONValue]? {
        if case .array(let a) = self { return a }
        return nil
    }
    /* JS truthiness pro textove hodnoty: null, prazdny retezec a whitespace
       se v polich typu textOrNull zahazuji. */
    public var isNullish: Bool {
        switch self {
        case .null: return true
        case .string(let s): return s.trimmingCharacters(in: .whitespaces).isEmpty
        default: return false
        }
    }
}

extension JSONValue: Codable {
    public init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() {
            self = .null
        } else if let b = try? container.decode(Bool.self) {
            self = .bool(b)
        } else if let n = try? container.decode(Double.self) {
            self = .number(n)
        } else if let s = try? container.decode(String.self) {
            self = .string(s)
        } else if let a = try? container.decode([JSONValue].self) {
            self = .array(a)
        } else if let o = try? container.decode([String: JSONValue].self) {
            self = .object(o)
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Unsupported JSON value")
        }
    }

    public func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .null: try container.encodeNil()
        case .bool(let b): try container.encode(b)
        case .number(let n): try container.encode(n)
        case .string(let s): try container.encode(s)
        case .array(let a): try container.encode(a)
        case .object(let o): try container.encode(o)
        }
    }
}
